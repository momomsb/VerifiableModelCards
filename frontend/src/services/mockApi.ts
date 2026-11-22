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
import type { MockRegistry } from './mockRegistry.ts'

/*
 * Implémentation factice du backend FastAPI, en mémoire.
 * Les cards générées sont « publiées » à une URI mock://cards/<n>.json, lisible
 * ensuite par fetchCard. La recherche porte sur les modèles du registre mock.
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

export function createMockApi(options: MockApiOptions = {}): ApiService {
  const latencyMs = options.latencyMs ?? 0
  const now = options.now ?? (() => new Date())
  const published = new Map<string, string>(Object.entries(options.initialCards ?? {})) // uri -> json
  let cardCount = 0

  function wait(): Promise<void> {
    return latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve()
  }

  function publish<T>(card: T): GeneratedCard<T> {
    const json = JSON.stringify(card, null, 2)
    const uri = `mock://cards/${++cardCount}.json`
    published.set(uri, json)
    return { card, json, uri }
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
        schemaVersion: MOCK_CARD_SCHEMA_VERSION,
        generatedAt: now().toISOString(),
        ...input,
      }
      return publish(card)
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
      throwIfInvalid(issues)

      const card: ModelCard = {
        kind: 'model',
        schemaVersion: MOCK_CARD_SCHEMA_VERSION,
        generatedAt: now().toISOString(),
        ...input,
      }
      return publish(card)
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
      await wait()
      const json = published.get(uri)
      if (json === undefined) {
        throw new ApiError('NOT_FOUND', `Card introuvable à l'adresse ${uri}.`, { status: 404 })
      }
      return json
    },
  }
}
