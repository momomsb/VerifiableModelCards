import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Bytes32Hex } from '../lib/hash.ts'
import type { ModelCardInput } from './api.ts'
import { createHttpApi } from './httpApi.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex

const modelInput: ModelCardInput = {
  name: 'iris-classifier',
  version: '1.0.0',
  intendedUse: 'Démo',
  modelType: 'RandomForestClassifier',
  framework: 'scikit-learn',
  weightsFile: 'model.pkl',
  weightsHash: h('a'),
  datasetId: 1n,
  datasetHash: h('d'),
  metrics: [{ name: 'accuracy', value: 0.95 }],
  limitations: '',
  license: 'MIT',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function stubFetch(response: Response | Error) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => {
    if (response instanceof Error) throw response
    return response
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('createHttpApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('envoie les champs du schéma (snake_case) et renvoie la card générée', async () => {
    const generated = { card: { name: 'iris-classifier' }, json: '{"name": "iris-classifier"}', sha256: h('f') }
    const fetch = stubFetch(json(generated))

    const result = await createHttpApi('http://localhost:8000/').generateModelCard(modelInput)

    expect(result).toEqual({ card: generated.card, json: generated.json })
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe('http://localhost:8000/cards/model/generate')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({
      name: 'iris-classifier',
      version: '1.0.0',
      intended_use: 'Démo',
      model: { type: 'RandomForestClassifier', framework: 'scikit-learn', weights_file: 'model.pkl', weights_sha256: h('a') },
      training_data: { dataset_id: 1, dataset_sha256: h('d') },
      metrics: [{ name: 'accuracy', value: 0.95 }],
      license: 'MIT', // limitations vide : absente
    })
  })

  it('traduit une 422 en VALIDATION_ERROR avec les noms de champs du formulaire', async () => {
    stubFetch(
      json(
        {
          detail: 'La card ne respecte pas le schéma attendu.',
          issues: [
            { field: 'model.weights_sha256', message: 'Hash attendu' },
            { field: 'metrics.0.name', message: 'Champ obligatoire.' },
          ],
        },
        422,
      ),
    )
    const error = await createHttpApi('http://api').generateModelCard(modelInput).catch((e: unknown) => e)
    expect(error).toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 422,
      issues: [
        { field: 'weightsHash', message: { fr: 'Hash attendu', en: 'Hash attendu' } },
        { field: 'metrics', message: { fr: 'Champ obligatoire.', en: 'Required field.' } },
      ],
    })
  })

  it('signale un backend injoignable (NETWORK_ERROR)', async () => {
    stubFetch(new TypeError('Failed to fetch'))
    await expect(createHttpApi('http://api').searchModels('iris')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('reprend le message du backend pour une erreur serveur', async () => {
    stubFetch(json({ detail: 'Lecture blockchain impossible : timeout' }, 502))
    await expect(createHttpApi('http://api').searchModels('')).rejects.toMatchObject({
      code: 'SERVER_ERROR',
      status: 502,
      message: 'Lecture blockchain impossible : timeout',
    })
  })

  it('convertit les résultats de recherche (IDs en bigint)', async () => {
    const fetch = stubFetch(
      json([{ model_id: 2, name: 'iris-classifier', version: '1.0.0', creator: '0xabc', dataset_id: 1, weights_sha256: h('b'), deprecated: true }]),
    )
    await expect(createHttpApi('http://api').searchModels(' iris v1 ')).resolves.toEqual([
      { id: 2n, name: 'iris-classifier', version: '1.0.0', weightsHash: h('b'), deprecated: true },
    ])
    expect(fetch.mock.calls[0]![0]).toBe('http://api/models?search=iris%20v1')
  })
})
