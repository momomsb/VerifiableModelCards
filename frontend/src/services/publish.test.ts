import { describe, expect, it } from 'vitest'
import type { Bytes32Hex } from '../lib/hash.ts'
import { MOCK_ACCOUNT, createMockRegistry } from './mockRegistry.ts'
import { cardFileName, registerPublication, type RegistrationRequest, type TxKind, type TxState } from './publish.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex

const newDataset: RegistrationRequest['dataset'] = {
  kind: 'new',
  input: { dataHash: h('d'), cardHash: h('e'), cardURI: 'mock://cards/1.json', name: 'Iris' },
}

const model: RegistrationRequest['model'] = {
  weightsHash: h('a'),
  cardHash: h('c'),
  cardURI: 'mock://cards/2.json',
  name: 'iris-classifier',
  version: '1.0.0',
}

/** Enregistre la suite des états de chaque transaction. */
function recorder() {
  const updates: Array<[TxKind, TxState['status']]> = []
  return { updates, onUpdate: (tx: TxKind, state: TxState) => updates.push([tx, state.status]) }
}

describe('registerPublication', () => {
  it('enregistre le dataset puis le modèle lié à son ID', async () => {
    const registry = createMockRegistry()
    const { updates, onUpdate } = recorder()

    const ids = await registerPublication(registry, { dataset: newDataset, model }, onUpdate)

    expect(ids).toEqual({ datasetId: 1n, modelId: 1n })
    expect(updates).toEqual([
      ['dataset', 'signing'],
      ['dataset', 'pending'],
      ['dataset', 'confirmed'],
      ['model', 'signing'],
      ['model', 'pending'],
      ['model', 'confirmed'],
    ])
    await expect(registry.getModel(1n)).resolves.toMatchObject({ datasetId: 1n, creator: MOCK_ACCOUNT })
  })

  it("n'envoie qu'une transaction pour un dataset existant", async () => {
    const registry = createMockRegistry()
    await registry.registerDataset(newDataset.input)
    const { updates, onUpdate } = recorder()

    const ids = await registerPublication(registry, { dataset: { kind: 'existing', id: 1n }, model }, onUpdate)

    expect(ids).toEqual({ datasetId: 1n, modelId: 1n })
    expect(updates.every(([tx]) => tx === 'model')).toBe(true)
  })

  it('reprend après un refus du modèle sans réenregistrer le dataset', async () => {
    const registry = createMockRegistry()
    const states: TxState[] = []
    const first = await registerPublication(registry, { dataset: newDataset, model }, (tx, state) => {
      if (tx === 'model') states.push(state)
      // Refus dans MetaMask au moment de signer le modèle.
      if (tx === 'dataset' && state.status === 'confirmed') registry.rejectNextWrite()
    })
    expect(first).toBeNull()
    expect(states.at(-1)).toEqual({
      status: 'failed',
      message: { fr: 'Transaction refusée dans MetaMask.', en: 'Transaction rejected in MetaMask.' },
      txHash: null,
    })

    const retry = await registerPublication(registry, { dataset: { kind: 'existing', id: 1n }, model }, () => {})
    expect(retry).toEqual({ datasetId: 1n, modelId: 1n })
    expect(registry.listDatasets()).toHaveLength(1)
  })

  it("s'arrête si le dataset est rejeté par le contrat (raison affichée)", async () => {
    const registry = createMockRegistry()
    await registry.registerDataset(newDataset.input)
    const states: Array<[TxKind, TxState]> = []

    const ids = await registerPublication(registry, { dataset: newDataset, model }, (tx, state) => states.push([tx, state]))

    expect(ids).toBeNull()
    expect(states.at(-1)).toEqual([
      'dataset',
      expect.objectContaining({
        status: 'failed',
        message: {
          fr: expect.stringContaining('ce dataset est déjà enregistré'),
          en: expect.stringContaining('this dataset is already registered'),
        },
      }),
    ])
    expect(states.some(([tx]) => tx === 'model')).toBe(false)
  })

  it('signale un portefeuille absent sans lever', async () => {
    const registry = createMockRegistry({ sender: null })
    const states: TxState[] = []
    await expect(
      registerPublication(registry, { dataset: { kind: 'existing', id: 1n }, model }, (_, s) => states.push(s)),
    ).resolves.toBeNull()
    expect(states.at(-1)).toMatchObject({ status: 'failed', message: { fr: expect.stringContaining('MetaMask') } })
  })
})

describe('cardFileName', () => {
  it('construit un nom de fichier sans accents ni espaces', () => {
    expect(cardFileName('model', 'Classifieur Iris', '1.0.0')).toBe('classifieur-iris-1.0.0.model-card.json')
    expect(cardFileName('dataset', 'Données météo (2026)')).toBe('donnees-meteo-2026.dataset-card.json')
  })

  it('utilise le type de card si le nom est vide après nettoyage', () => {
    expect(cardFileName('dataset', '***')).toBe('dataset.dataset-card.json')
  })
})
