import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Bytes32Hex } from '../lib/hash.ts'
import type { DatasetCardInput, ModelCardInput } from './api.ts'
import { createMockApi } from './mockApi.ts'
import { createMockRegistry } from './mockRegistry.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex

const modelInput: ModelCardInput = {
  name: 'iris-classifier',
  version: '1.0.0',
  intendedUse: 'Classification de fleurs',
  modelType: 'RandomForestClassifier',
  framework: 'scikit-learn',
  weightsFile: 'model.pkl',
  weightsHash: h('a'),
  datasetHash: h('d'),
  metrics: [{ name: 'accuracy', value: 0.95, testSet: 'iris_test' }],
  license: 'MIT',
}

const datasetInput: DatasetCardInput = {
  name: 'iris-dataset',
  source: 'UCI',
  collectionMethod: 'Mesures manuelles',
  size: '150 lignes',
  license: 'CC0-1.0',
  dataHash: h('d'),
}

describe('createMockApi : génération de cards', () => {
  it('génère une model card au format du schéma backend, sans la publier', async () => {
    const { card, json } = await createMockApi().generateModelCard({ ...modelInput, datasetId: 3n })

    expect(card).toEqual({
      schema_version: '1.0',
      name: 'iris-classifier',
      version: '1.0.0',
      intended_use: 'Classification de fleurs',
      model: { type: 'RandomForestClassifier', framework: 'scikit-learn', weights_file: 'model.pkl', weights_sha256: h('a') },
      training_data: { dataset_id: 3, dataset_sha256: h('d') },
      metrics: [{ name: 'accuracy', value: 0.95, test_set: 'iris_test' }],
      license: 'MIT',
    })
    // Même ordre de clés que le schéma (et donc que le backend) : schema_version en tête.
    expect(Object.keys(card)[0]).toBe('schema_version')
    expect(json).toBe(JSON.stringify(card, null, 2))
  })

  it("omet dataset_id pour un dataset pas encore enregistré", async () => {
    const { card } = await createMockApi().generateModelCard(modelInput)
    expect(card.training_data).toEqual({ dataset_sha256: h('d') })
  })

  it('génère une dataset card, retire les espaces et les champs facultatifs vides', async () => {
    const { card } = await createMockApi().generateDatasetCard({ ...datasetInput, name: ' iris-dataset ', preprocessing: '  ' })
    expect(card).toEqual({
      schema_version: '1.0',
      name: 'iris-dataset',
      source: 'UCI',
      collection_method: 'Mesures manuelles',
      size: '150 lignes',
      license: 'CC0-1.0',
      data_sha256: h('d'),
    })
  })

  it('renvoie une erreur 422 avec les champs du formulaire', async () => {
    const error = await createMockApi()
      .generateModelCard({ ...modelInput, name: 'iris classifier', framework: ' ', weightsHash: '0x12' as Bytes32Hex, metrics: [] })
      .catch((e: unknown) => e)

    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', status: 422 })
    const fields = (error as { issues: { field: string }[] }).issues.map((i) => i.field)
    expect(fields).toEqual(expect.arrayContaining(['name', 'framework', 'weightsHash', 'metrics']))
  })

  it('refuse un datasetHash ou un datasetId invalide', async () => {
    const api = createMockApi()
    await expect(api.generateModelCard({ ...modelInput, datasetHash: 'abc' as Bytes32Hex })).rejects.toMatchObject({
      issues: [expect.objectContaining({ field: 'datasetHash' })],
    })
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
    await registry.registerDataset({ dataHash: h('d'), cardHash: h('e'), cardURI: 'mock://cards/0.json', name: 'iris-dataset' })
    const base = { cardHash: h('c'), cardURI: 'mock://cards/1.json', datasetId: 1n }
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
