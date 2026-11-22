import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Bytes32Hex } from '../lib/hash.ts'
import type { ModelCardInput } from './api.ts'
import { createMockApi } from './mockApi.ts'
import { createMockRegistry } from './mockRegistry.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex
const NOW = new Date('2026-11-22T10:00:00Z')

const modelInput: ModelCardInput = {
  name: 'iris-classifier',
  version: '1.0.0',
  description: 'Classifieur de fleurs',
  license: 'MIT',
  weightsHash: h('a'),
}

describe('createMockApi : génération de cards', () => {
  it('génère une model card en snake_case sans la publier', async () => {
    const api = createMockApi({ now: () => NOW })
    const { card, json } = await api.generateModelCard({ ...modelInput, datasetId: 3n, datasetHash: h('d') })

    expect(card).toEqual({
      kind: 'model',
      schema_version: '1.0',
      generated_at: '2026-11-22T10:00:00.000Z',
      name: 'iris-classifier',
      version: '1.0.0',
      description: 'Classifieur de fleurs',
      license: 'MIT',
      intended_use: null,
      limitations: null,
      weights_sha256: h('a'),
      dataset_id: 3,
      dataset_sha256: h('d'),
    })
    expect(json).toBe(JSON.stringify(card, null, 2))
    expect(card).not.toHaveProperty('uri')
  })

  it('met dataset_id à null pour un dataset pas encore enregistré', async () => {
    const { card } = await createMockApi().generateModelCard({ ...modelInput, datasetHash: h('d') })
    expect(card).toMatchObject({ dataset_id: null, dataset_sha256: h('d') })
  })

  it('génère une dataset card et supprime les espaces superflus', async () => {
    const { card } = await createMockApi().generateDatasetCard({
      name: ' Iris ',
      description: '150 fleurs',
      license: 'CC-BY-4.0',
      source: '  ',
      dataHash: h('d'),
    })
    expect(card).toMatchObject({ kind: 'dataset', name: 'Iris', source: null, data_sha256: h('d') })
  })

  it('renvoie une erreur 422 détaillée pour une card invalide', async () => {
    const api = createMockApi()
    const error = await api
      .generateModelCard({ ...modelInput, name: ' ', weightsHash: '0x12' as Bytes32Hex })
      .catch((e: unknown) => e)

    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', status: 422 })
    expect(error).toHaveProperty(
      'issues',
      expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'weightsHash' }),
      ]),
    )
  })

  it('accepte une card sans datasetHash mais refuse un datasetHash ou un datasetId invalide', async () => {
    const api = createMockApi()
    await expect(api.generateModelCard(modelInput)).resolves.toBeDefined()
    await expect(
      api.generateModelCard({ ...modelInput, datasetHash: 'abc' as Bytes32Hex }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(api.generateModelCard({ ...modelInput, datasetId: 0n })).rejects.toMatchObject({
      issues: [expect.objectContaining({ field: 'datasetId' })],
    })
  })
})

describe('createMockApi : publication et fetchCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('publishCard sert le texte exact à une URI mock:// unique', async () => {
    const api = createMockApi()
    const a = await api.publishCard('{"a":1}')
    const b = await api.publishCard('{"a":1}')
    expect(a).toMatch(/^mock:\/\/cards\/\d+\.json$/)
    expect(a).not.toBe(b)
    await expect(api.fetchCard(a)).resolves.toBe('{"a":1}')
  })

  it('renvoie NOT_FOUND (404) pour une URI mock inconnue', async () => {
    await expect(createMockApi().fetchCard('mock://cards/99.json')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
  })

  it('télécharge réellement les autres URI (https, ipfs)', async () => {
    const fetch = vi.fn(async () => new Response('{"vraie":"card"}'))
    vi.stubGlobal('fetch', fetch)
    await expect(createMockApi().fetchCard('https://example.org/card.json')).resolves.toBe('{"vraie":"card"}')
    expect(fetch).toHaveBeenCalledWith('https://example.org/card.json', { cache: 'no-store' })
  })
})

describe('createMockApi : searchModels', () => {
  async function setup() {
    const registry = createMockRegistry()
    const base = { cardHash: h('c'), cardURI: 'mock://cards/1.json' }
    await registry.registerModel({ ...base, weightsHash: h('a'), name: 'iris-classifier', version: '1.0.0' })
    await registry.registerModel({ ...base, weightsHash: h('b'), name: 'mnist-cnn', version: '2.1.0' })
    return createMockApi({ registry })
  }

  it('cherche par nom, sans tenir compte de la casse', async () => {
    const results = await (await setup()).searchModels('IRIS')
    expect(results).toEqual([
      { id: 1n, name: 'iris-classifier', version: '1.0.0', weightsHash: h('a'), deprecated: false },
    ])
  })

  it('cherche par version et par préfixe de hash', async () => {
    const api = await setup()
    await expect(api.searchModels('2.1')).resolves.toMatchObject([{ id: 2n }])
    await expect(api.searchModels('0xbbbb')).resolves.toMatchObject([{ id: 2n }])
  })

  it('renvoie tous les modèles pour une requête vide', async () => {
    await expect((await setup()).searchModels('  ')).resolves.toHaveLength(2)
  })

  it('renvoie une liste vide sans registre', async () => {
    await expect(createMockApi().searchModels('iris')).resolves.toEqual([])
  })
})
