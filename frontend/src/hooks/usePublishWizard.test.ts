import { describe, expect, it } from 'vitest'
import type { Bytes32Hex } from '../lib/hash.ts'
import { sameText } from '../lib/i18n.ts'
import type { DatasetCard, ModelCard } from '../services/index.ts'
import { MOCK_SEED } from '../services/mockSeed.ts'
import {
  INITIAL_WIZARD,
  isLocked,
  isStepComplete,
  maxReachableStep,
  registrationRequest,
  wizardReducer,
  type DatasetChoice,
  type ModelDraft,
  type WizardAction,
  type WizardState,
} from './usePublishWizard.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex

const newDataset: DatasetChoice = {
  kind: 'new',
  fileName: 'iris.csv',
  dataHash: h('d'),
  draft: { card: { name: 'Iris' } as DatasetCard, json: '{}', cardHash: h('e') },
}

const existingDataset: DatasetChoice = { kind: 'existing', record: MOCK_SEED.registry.datasets[0]! }

const model: ModelDraft = {
  fileName: 'iris.pkl',
  weightsHash: h('a'),
  draft: { card: { name: 'iris-classifier', version: '2.0.0' } as ModelCard, json: '{}', cardHash: h('c') },
}

const run = (...actions: WizardAction[]) => actions.reduce(wizardReducer, INITIAL_WIZARD)

/** Assistant prêt à enregistrer un nouveau dataset et un modèle. */
const ready = (): WizardState =>
  run(
    { type: 'setDataset', dataset: newDataset },
    { type: 'setModel', model },
    { type: 'setPublished', card: 'dataset', value: { uri: 'mock://d' } },
    { type: 'setPublished', card: 'model', value: { uri: 'mock://m' } },
    { type: 'goTo', step: 4 },
  )

describe('wizardReducer', () => {
  it("n'autorise pas à sauter une étape non terminée", () => {
    expect(run({ type: 'goTo', step: 2 }).step).toBe(1)
    const state = run({ type: 'setDataset', dataset: newDataset }, { type: 'goTo', step: 3 })
    expect(state.step).toBe(1)
    expect(maxReachableStep(state)).toBe(2)
  })

  it('exige la dataset card seulement pour un nouveau dataset', () => {
    const withExisting = run(
      { type: 'setDataset', dataset: existingDataset },
      { type: 'setModel', model },
      { type: 'setPublished', card: 'model', value: { uri: 'mock://m' } },
    )
    expect(isStepComplete(withExisting, 3)).toBe(true)

    const withNew = run(
      { type: 'setDataset', dataset: newDataset },
      { type: 'setModel', model },
      { type: 'setPublished', card: 'model', value: { uri: 'mock://m' } },
    )
    expect(isStepComplete(withNew, 3)).toBe(false)
  })

  it('efface le modèle et les publications quand le dataset change', () => {
    const state = wizardReducer(ready(), { type: 'setDataset', dataset: existingDataset })
    expect(state.model).toBeNull()
    expect(state.published).toEqual({ dataset: null, model: null })
  })

  it('efface la publication de la model card quand le modèle change', () => {
    const state = wizardReducer(ready(), { type: 'setModel', model: null })
    expect(state.published).toEqual({ dataset: { uri: 'mock://d' }, model: null })
  })

  it('fige les données dès qu’une transaction est partie', () => {
    const state = wizardReducer(ready(), { type: 'txUpdate', tx: 'dataset', state: { status: 'signing' } })
    expect(isLocked(state)).toBe(true)
    expect(wizardReducer(state, { type: 'goTo', step: 1 })).toBe(state)
    expect(wizardReducer(state, { type: 'setDataset', dataset: null })).toBe(state)
  })

  it('autorise à nouveau les modifications après un échec', () => {
    const state = wizardReducer(ready(), {
      type: 'txUpdate',
      tx: 'dataset',
      state: { status: 'failed', message: sameText('refusé'), txHash: null },
    })
    expect(isLocked(state)).toBe(false)
    expect(wizardReducer(state, { type: 'goTo', step: 3 }).step).toBe(3)
  })
})

describe('registrationRequest', () => {
  it("est null tant que l'assistant n'est pas prêt", () => {
    expect(registrationRequest(run({ type: 'setDataset', dataset: newDataset }))).toBeNull()
  })

  it('construit les deux enregistrements avec les URI vérifiées', () => {
    expect(registrationRequest(ready())).toEqual({
      dataset: {
        kind: 'new',
        input: { dataHash: h('d'), cardHash: h('e'), cardURI: 'mock://d', name: 'Iris' },
      },
      model: {
        weightsHash: h('a'),
        cardHash: h('c'),
        cardURI: 'mock://m',
        name: 'iris-classifier',
        version: '2.0.0',
        parentId: 0n,
      },
    })
  })

  it('reprend un dataset confirmé comme existant (pas de second envoi)', () => {
    const state = wizardReducer(ready(), {
      type: 'txUpdate',
      tx: 'dataset',
      state: { status: 'confirmed', id: 7n, txHash: h('f') },
    })
    expect(registrationRequest(state)?.dataset).toEqual({ kind: 'existing', id: 7n })
  })

  it('utilise l’ID du dataset existant', () => {
    const state = run(
      { type: 'setDataset', dataset: existingDataset },
      { type: 'setModel', model },
      { type: 'setPublished', card: 'model', value: { uri: 'mock://m' } },
    )
    expect(registrationRequest(state)?.dataset).toEqual({ kind: 'existing', id: 1n })
  })
})
