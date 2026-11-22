import { isBytes32Hex } from '../lib/hash.ts'
import {
  ApiError,
  type ApiService,
  type DatasetCard,
  type DatasetCardInput,
  type GeneratedCard,
  type ModelCard,
  type ModelCardInput,
  type ValidationIssue,
} from './api.ts'
import { fetchCardOverHttp } from './cardFetch.ts'
import type { MockRegistry } from './mockRegistry.ts'

/*
 * Implémentation factice du backend FastAPI, en mémoire.
 * Comme le vrai backend, il valide et met en forme les cards sans les publier.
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
  /** Horloge utilisée pour `generatedAt`. Défaut : la date courante. */
  now?: () => Date
  /** Cards déjà publiées : URI -> texte JSON exact. */
  initialCards?: Record<string, string>
}

/** ApiService + hébergement simulé des cards, réservé au mode mock. */
export interface MockApi extends ApiService {
  /** Publie le texte exact d'une card et renvoie son URI mock://. */
  publishCard(json: string): Promise<string>
}

/** Champ optionnel du formulaire : chaîne vide → null dans la card. */
function optional(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

function required(value: string | undefined, field: string, issues: ValidationIssue[]): void {
  if (value === undefined || value.trim() === '') {
    issues.push({ field, message: 'Champ obligatoire.' })
  }
}

function hash(value: string | undefined, field: string, issues: ValidationIssue[], optional = false): void {
  if (optional && value === undefined) return
  if (value === undefined || !isBytes32Hex(value)) {
    issues.push({ field, message: 'Hash SHA-256 attendu : "0x" + 64 caractères hexadécimaux minuscules.' })
  }
}

function throwIfInvalid(issues: ValidationIssue[]): void {
  if (issues.length > 0) {
    throw new ApiError('VALIDATION_ERROR', 'La card ne respecte pas le schéma attendu.', {
      status: 422,
      issues,
    })
  }
}

export function createMockApi(options: MockApiOptions = {}): MockApi {
  const latencyMs = options.latencyMs ?? 0
  const now = options.now ?? (() => new Date())
  const published = new Map<string, string>(Object.entries(options.initialCards ?? {})) // uri -> json
  let cardCount = 0

  function wait(): Promise<void> {
    return latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve()
  }

  function generated<T>(card: T): GeneratedCard<T> {
    return { card, json: JSON.stringify(card, null, 2) }
  }

  return {
    async generateDatasetCard(input: DatasetCardInput) {
      await wait()
      const issues: ValidationIssue[] = []
      required(input.name, 'name', issues)
      required(input.description, 'description', issues)
      required(input.license, 'license', issues)
      hash(input.dataHash, 'dataHash', issues)
      throwIfInvalid(issues)

      const card: DatasetCard = {
        kind: 'dataset',
        schema_version: MOCK_CARD_SCHEMA_VERSION,
        generated_at: now().toISOString(),
        name: input.name.trim(),
        description: input.description.trim(),
        license: input.license.trim(),
        source: optional(input.source),
        data_sha256: input.dataHash,
      }
      return generated(card)
    },

    async generateModelCard(input: ModelCardInput) {
      await wait()
      const issues: ValidationIssue[] = []
      required(input.name, 'name', issues)
      required(input.version, 'version', issues)
      required(input.description, 'description', issues)
      required(input.license, 'license', issues)
      hash(input.weightsHash, 'weightsHash', issues)
      hash(input.datasetHash, 'datasetHash', issues, true)
      if (input.datasetId !== undefined && input.datasetId <= 0n) {
        issues.push({ field: 'datasetId', message: 'Identifiant de dataset attendu (entier ≥ 1).' })
      }
      throwIfInvalid(issues)

      const card: ModelCard = {
        kind: 'model',
        schema_version: MOCK_CARD_SCHEMA_VERSION,
        generated_at: now().toISOString(),
        name: input.name.trim(),
        version: input.version.trim(),
        description: input.description.trim(),
        license: input.license.trim(),
        intended_use: optional(input.intendedUse),
        limitations: optional(input.limitations),
        weights_sha256: input.weightsHash,
        dataset_id: input.datasetId === undefined ? null : Number(input.datasetId),
        dataset_sha256: input.datasetHash ?? null,
      }
      return generated(card)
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
        throw new ApiError('NOT_FOUND', `Card introuvable à l'adresse ${uri}.`, { status: 404 })
      }
      return json
    },
  }
}
