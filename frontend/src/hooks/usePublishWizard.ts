import { useReducer } from 'react'
import type { Bytes32Hex } from '../lib/hash.ts'
import { text, type Localized } from '../lib/i18n.ts'
import {
  TX_IDLE,
  type CardDraft,
  type DatasetCard,
  type DatasetRecord,
  type ModelCard,
  type RegistrationRequest,
  type TxKind,
  type TxState,
} from '../services/index.ts'

/*
 * État de l'assistant /publish. Seuls les résultats de chaque étape sont stockés ici ;
 * l'état transitoire (formulaire, calcul du hash...) reste dans le composant de l'étape.
 * Modifier une étape efface les suivantes : la model card dépend du dataset, et les cards
 * publiées dépendent des cards générées.
 */

export type WizardStep = 1 | 2 | 3 | 4

export const STEP_LABELS: Record<WizardStep, Localized> = {
  1: text('Dataset', 'Dataset'),
  2: text('Modèle', 'Model'),
  3: text('Publication', 'Publication'),
  4: text('Enregistrement', 'Registration'),
}

export type DatasetChoice =
  /** Dataset déjà enregistré : réutilisé, aucune transaction. */
  | { kind: 'existing'; record: DatasetRecord }
  /** Nouveau dataset : hash local + card générée, enregistré à l'étape 4. */
  | { kind: 'new'; fileName: string; dataHash: Bytes32Hex; draft: CardDraft<DatasetCard> }

export interface ModelDraft {
  fileName: string
  weightsHash: Bytes32Hex
  draft: CardDraft<ModelCard>
}

/** URI d'une card publiée dont le contenu a été vérifié (hash identique). */
export interface VerifiedUri {
  uri: string
}

export interface WizardState {
  step: WizardStep
  dataset: DatasetChoice | null
  model: ModelDraft | null
  published: Record<TxKind, VerifiedUri | null>
  tx: Record<TxKind, TxState>
}

export type WizardAction =
  | { type: 'goTo'; step: WizardStep }
  | { type: 'setDataset'; dataset: DatasetChoice | null }
  | { type: 'setModel'; model: ModelDraft | null }
  | { type: 'setPublished'; card: TxKind; value: VerifiedUri | null }
  | { type: 'txUpdate'; tx: TxKind; state: TxState }
  | { type: 'reset' }

export const INITIAL_WIZARD: WizardState = {
  step: 1,
  dataset: null,
  model: null,
  published: { dataset: null, model: null },
  tx: { dataset: TX_IDLE, model: TX_IDLE },
}

const NO_PUBLICATION: WizardState['published'] = { dataset: null, model: null }

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  if (action.type === 'reset') return INITIAL_WIZARD
  if (action.type === 'txUpdate') return { ...state, tx: { ...state.tx, [action.tx]: action.state } }

  // Une fois une transaction partie, les données à enregistrer sont figées.
  if (isLocked(state)) return state

  switch (action.type) {
    case 'goTo':
      return action.step <= maxReachableStep(state) ? { ...state, step: action.step } : state
    case 'setDataset':
      return { ...state, dataset: action.dataset, model: null, published: NO_PUBLICATION, tx: INITIAL_WIZARD.tx }
    case 'setModel':
      return { ...state, model: action.model, published: { ...state.published, model: null }, tx: INITIAL_WIZARD.tx }
    case 'setPublished':
      return { ...state, published: { ...state.published, [action.card]: action.value }, tx: INITIAL_WIZARD.tx }
  }
}

/** true si une transaction est en cours ou déjà confirmée : plus de retour en arrière. */
export function isLocked(state: WizardState): boolean {
  return Object.values(state.tx).some((tx) => tx.status !== 'idle' && tx.status !== 'failed')
}

/** Une transaction attend MetaMask ou le minage. */
export function isRegistering(state: WizardState): boolean {
  return Object.values(state.tx).some((tx) => tx.status === 'signing' || tx.status === 'pending')
}

/** true si la card de dataset doit être publiée (nouveau dataset). */
export function needsDatasetCard(state: WizardState): boolean {
  return state.dataset?.kind === 'new'
}

/** Étape `step` terminée : on peut passer à la suivante. */
export function isStepComplete(state: WizardState, step: WizardStep): boolean {
  switch (step) {
    case 1:
      return state.dataset !== null
    case 2:
      return state.model !== null
    case 3:
      return state.published.model !== null && (!needsDatasetCard(state) || state.published.dataset !== null)
    case 4:
      return state.tx.model.status === 'confirmed'
  }
}

/** Dernière étape accessible : toutes les précédentes sont terminées. */
export function maxReachableStep(state: WizardState): WizardStep {
  let step: WizardStep = 1
  while (step < 4 && isStepComplete(state, step)) step = (step + 1) as WizardStep
  return step
}

/**
 * Transactions à envoyer, ou null si l'assistant n'est pas prêt. Si le dataset a déjà été
 * confirmé (le modèle avait échoué), il est repris comme existant : pas de second envoi.
 */
export function registrationRequest(state: WizardState): RegistrationRequest | null {
  const { dataset, model, published, tx } = state
  if (!dataset || !model || !published.model || maxReachableStep(state) < 4) return null

  let datasetPart: RegistrationRequest['dataset']
  if (dataset.kind === 'existing') {
    datasetPart = { kind: 'existing', id: dataset.record.id }
  } else if (tx.dataset.status === 'confirmed') {
    datasetPart = { kind: 'existing', id: tx.dataset.id }
  } else {
    if (!published.dataset) return null
    datasetPart = {
      kind: 'new',
      input: {
        dataHash: dataset.dataHash,
        cardHash: dataset.draft.cardHash,
        cardURI: published.dataset.uri,
        name: dataset.draft.card.name,
      },
    }
  }

  return {
    dataset: datasetPart,
    model: {
      weightsHash: model.weightsHash,
      cardHash: model.draft.cardHash,
      cardURI: published.model.uri,
      name: model.draft.card.name,
      version: model.draft.card.version,
      parentId: 0n,
    },
  }
}

export function usePublishWizard() {
  return useReducer(wizardReducer, INITIAL_WIZARD)
}
