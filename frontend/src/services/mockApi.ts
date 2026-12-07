import { isBytes32Hex } from '../lib/hash.ts'
import { text } from '../lib/i18n.ts'
import {
  ApiError,
  type ApiService,
  type DatasetCard,
  type GeneratedCard,
  type ModelCard,
  type ValidationIssue,
} from './api.ts'
import { backendText } from './backendText.ts'
import { CARD_MESSAGES, datasetCardFields, formField, modelCardFields, type CardKind } from './cardFields.ts'
import { fetchCardOverHttp } from './cardFetch.ts'
import type { MockRegistry } from './mockRegistry.ts'

/*
 * Implémentation factice du backend FastAPI, en mémoire.
 * Comme le vrai backend, il valide et met en forme les cards sans les publier, avec les mêmes
 * règles principales que backend/schemas/*.schema.json et les mêmes messages.
 * `publishCard` simule l'hébergement (GitHub, IPFS...) à une URI mock://cards/<n>.json.
 * fetchCard lit les URI mock:// en mémoire et télécharge réellement les autres (https, ipfs).
 * La recherche porte sur les modèles du registre mock.
 */

export const MOCK_CARD_SCHEMA_VERSION = '1.0'

export interface MockApiOptions {
  /** Registre mock sur lequel porte searchModels. Sans registre, la recherche est vide. */
  registry?: MockRegistry
  /** Latence simulée (ms) de chaque requête. Défaut : 0. */
  latencyMs?: number
  /** Cards déjà publiées : URI -> texte JSON exact. */
  initialCards?: Record<string, string>
}

/** ApiService + hébergement simulé des cards, réservé au mode mock. */
export interface MockApi extends ApiService {
  /** Publie le texte exact d'une card et renvoie son URI mock://. */
  publishCard(json: string): Promise<string>
}

const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const VERSION_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+$/

/** Petit validateur : accumule les erreurs avec le chemin du schéma, comme le backend. */
function checker() {
  const issues: { path: string; message: string }[] = []
  const add = (path: string, message: string) => issues.push({ path, message })
  return {
    issues,
    required(path: string, value: unknown) {
      if (value === undefined || value === '') add(path, CARD_MESSAGES.required)
      return value !== undefined && value !== ''
    },
    hash(path: string, value: string | undefined) {
      if (this.required(path, value) && !isBytes32Hex(value as string)) add(path, CARD_MESSAGES.hash)
    },
    pattern(path: string, value: string | undefined, regex: RegExp, message: string) {
      if (this.required(path, value) && !regex.test(value as string)) add(path, message)
    },
  }
}

/** Lève une erreur 422 comme le backend, avec les champs traduits vers ceux du formulaire. */
function throwIfInvalid(kind: CardKind, issues: { path: string; message: string }[]): void {
  if (issues.length === 0) return
  const mapped: ValidationIssue[] = issues.map((i) => ({ field: formField(kind, i.path), message: backendText(i.message) }))
  throw new ApiError('VALIDATION_ERROR', backendText('La card ne respecte pas le schéma attendu.'), {
    status: 422,
    issues: mapped,
  })
}

/** Texte JSON exact de la card : schema_version en tête, puis les champs dans l'ordre du schéma. */
function generated<T>(fields: object): GeneratedCard<T> {
  const card = { schema_version: MOCK_CARD_SCHEMA_VERSION, ...fields } as T
  return { card, json: JSON.stringify(card, null, 2) }
}

export function createMockApi(options: MockApiOptions = {}): MockApi {
  const latencyMs = options.latencyMs ?? 0
  const published = new Map<string, string>(Object.entries(options.initialCards ?? {})) // uri -> json
  let cardCount = 0

  function wait(): Promise<void> {
    return latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve()
  }

  return {
    async generateDatasetCard(input) {
      await wait()
      const fields = datasetCardFields(input)
      const c = checker()
      c.pattern('name', fields.name, NAME_PATTERN, CARD_MESSAGES.name)
      c.required('source', fields.source)
      c.required('collection_method', fields.collection_method)
      c.required('size', fields.size)
      c.required('license', fields.license)
      c.hash('data_sha256', fields.data_sha256)
      throwIfInvalid('dataset', c.issues)
      return generated<DatasetCard>(fields)
    },

    async generateModelCard(input) {
      await wait()
      const fields = modelCardFields(input)
      const c = checker()
      c.pattern('name', fields.name, NAME_PATTERN, CARD_MESSAGES.name)
      c.pattern('version', fields.version, VERSION_PATTERN, CARD_MESSAGES.version)
      c.required('intended_use', fields.intended_use)
      c.required('model.type', fields.model.type)
      c.required('model.framework', fields.model.framework)
      c.required('model.weights_file', fields.model.weights_file)
      c.hash('model.weights_sha256', fields.model.weights_sha256)
      c.hash('training_data.dataset_sha256', fields.training_data.dataset_sha256)
      const datasetId = fields.training_data.dataset_id
      if (datasetId !== undefined && datasetId < 1) c.issues.push({ path: 'training_data.dataset_id', message: CARD_MESSAGES.datasetId })
      if (fields.metrics.length === 0) c.issues.push({ path: 'metrics', message: CARD_MESSAGES.metrics })
      fields.metrics.forEach((m, i) => c.required(`metrics.${i}.name`, m.name))
      c.required('license', fields.license)
      throwIfInvalid('model', c.issues)
      return generated<ModelCard>(fields)
    },

    async publishCard(json: string) {
      await wait()
      const uri = `mock://cards/${++cardCount}.json`
      published.set(uri, json)
      return uri
    },

    async searchModels(query: string) {
      await wait()
      const q = query.trim().toLowerCase()
      return (options.registry?.listModels() ?? [])
        .filter(
          (m) =>
            q === '' ||
            m.name.toLowerCase().includes(q) ||
            m.version.toLowerCase().includes(q) ||
            m.weightsHash.startsWith(q),
        )
        .map(({ id, name, version, weightsHash, deprecated }) => ({
          id,
          name,
          version,
          weightsHash,
          deprecated,
        }))
    },

    async fetchCard(uri: string) {
      if (!uri.startsWith('mock://')) return fetchCardOverHttp(uri)
      await wait()
      const json = published.get(uri)
      if (json === undefined) {
        throw new ApiError('NOT_FOUND', text(`Card introuvable à l'adresse ${uri}.`, `No card found at ${uri}.`), {
          status: 404,
        })
      }
      return json
    },
  }
}
