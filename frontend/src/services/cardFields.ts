import type { DatasetCardInput, ModelCardInput } from './api.ts'

/*
 * Passage entre les champs du formulaire (camelCase) et ceux du schéma JSON des cards
 * (snake_case, backend/schemas/*.schema.json). Partagé par le client HTTP et par le mock,
 * pour qu'ils envoient et produisent exactement les mêmes cards.
 */

export type CardKind = 'dataset' | 'model'

/** Retire les espaces autour des textes et les champs vides, en gardant l'ordre des clés. */
export function cleanFields<T>(value: T): T {
  if (typeof value === 'string') return value.trim() as T
  if (Array.isArray(value)) return value.map(cleanFields) as T
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([key, v]) => [key, cleanFields(v)] as const)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
    return Object.fromEntries(entries) as T
  }
  return value
}

/** Corps de POST /cards/dataset/generate : champs du schéma, dans son ordre, sans schema_version. */
export function datasetCardFields(input: DatasetCardInput) {
  return cleanFields({
    name: input.name,
    source: input.source,
    collection_method: input.collectionMethod,
    size: input.size,
    license: input.license,
    preprocessing: input.preprocessing,
    data_sha256: input.dataHash,
  })
}

/** Corps de POST /cards/model/generate : champs du schéma, dans son ordre, sans schema_version. */
export function modelCardFields(input: ModelCardInput) {
  return cleanFields({
    name: input.name,
    version: input.version,
    intended_use: input.intendedUse,
    out_of_scope_use: input.outOfScopeUse,
    model: {
      type: input.modelType,
      framework: input.framework,
      weights_file: input.weightsFile,
      weights_sha256: input.weightsHash,
    },
    training_data: {
      // bigint → number : JSON ne connaît pas les bigint (les IDs restent petits).
      dataset_id: input.datasetId === undefined ? undefined : Number(input.datasetId),
      dataset_sha256: input.datasetHash,
    },
    metrics: input.metrics.map((m) => ({ name: m.name, value: m.value, test_set: m.testSet })),
    limitations: input.limitations,
    license: input.license,
    parent_id: input.parentId === undefined || input.parentId === 0n ? undefined : Number(input.parentId),
  })
}

/** Chemin d'un champ du schéma → nom du champ du formulaire, pour afficher l'erreur au bon endroit. */
const FORM_FIELD: Record<CardKind, Record<string, string>> = {
  dataset: {
    collection_method: 'collectionMethod',
    data_sha256: 'dataHash',
  },
  model: {
    intended_use: 'intendedUse',
    out_of_scope_use: 'outOfScopeUse',
    'model.type': 'modelType',
    'model.framework': 'framework',
    'model.weights_file': 'weightsFile',
    'model.weights_sha256': 'weightsHash',
    'training_data.dataset_id': 'datasetId',
    'training_data.dataset_sha256': 'datasetHash',
    parent_id: 'parentId',
  },
}

/** "metrics.0.value" → "metrics" ; "collection_method" → "collectionMethod" ; inconnu → inchangé. */
export function formField(kind: CardKind, schemaPath: string): string {
  if (schemaPath === 'metrics' || schemaPath.startsWith('metrics.')) return 'metrics'
  return FORM_FIELD[kind][schemaPath] ?? schemaPath
}

/** Messages de validation, identiques à ceux du backend (app/validation.py). */
export const CARD_MESSAGES = {
  required: 'Champ obligatoire.',
  hash: 'Hash SHA-256 attendu : "0x" + 64 caractères hexadécimaux minuscules.',
  name: 'Lettres, chiffres, « . », « _ » et « - » uniquement, sans espace (ex : iris-classifier).',
  version: 'Version au format X.Y.Z (ex : 1.0.0).',
  metrics: 'Au moins 1 élément(s) attendu(s).',
  datasetId: 'Doit être supérieur ou égal à 1.',
} as const
