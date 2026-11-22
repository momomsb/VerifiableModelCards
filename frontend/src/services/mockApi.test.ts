import { describe, expect, it } from 'vitest'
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
  it('génère une card de modèle publiée à une URI lisible par fetchCard', async () => {
    const api = createMockApi({ now: () => NOW })
    const { card, json, uri } = await api.generateModelCard(modelInput)

    expect(card).toEqual({
      kind: 'model',
      schemaVersion: '1.0',
      generatedAt: '2026-11-22T10:00:00.000Z',
      ...modelInput,
    })
    expect(JSON.parse(json)).toEqual(card)
    await expect(api.fetchCard(uri)).resolves.toBe(json)
  })

  it('génère une card de dataset', async () => {
    const api = createMockApi()
    const { card } = await api.generateDatasetCard({
      name: 'Iris',
      description: '150 fleurs',
      license: 'CC-BY-4.0',
      dataHash: h('d'),
    })
    expect(card.kind).toBe('dataset')
  })

  it('attribue une URI différente à chaque card', async () => {
    const api = createMockApi()
    const a = await api.generateModelCard(modelInput)
    const b = await api.generateModelCard(modelInput)
    expect(a.uri).not.toBe(b.uri)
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

  it('accepte une card sans datasetHash mais refuse un datasetHash mal formé', async () => {
    const api = createMockApi()
    await expect(api.generateModelCard(modelInput)).resolves.toBeDefined()
    await expect(
      api.generateModelCard({ ...modelInput, datasetHash: 'abc' as Bytes32Hex }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

describe('createMockApi : fetchCard', () => {
  it('renvoie NOT_FOUND (404) pour une URI inconnue', async () => {
    await expect(createMockApi().fetchCard('mock://cards/99.json')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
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
