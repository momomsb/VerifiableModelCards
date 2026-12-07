import type { Bytes32Hex } from '../lib/hash.ts'
import { text } from '../lib/i18n.ts'
import {
  ApiError,
  type ApiService,
  type DatasetCard,
  type GeneratedCard,
  type ModelCard,
  type ModelSummary,
  type ValidationIssue,
} from './api.ts'
import { backendText } from './backendText.ts'
import { datasetCardFields, formField, modelCardFields, type CardKind } from './cardFields.ts'
import { fetchCardOverHttp } from './cardFetch.ts'

/*
 * Client HTTP du backend FastAPI (VITE_API_URL). Voir backend/README.md pour les routes.
 * Le backend ne reçoit jamais de fichier : seulement les champs des cards et leurs hash.
 * Les cards publiées sont téléchargées directement chez leur hébergeur (fetchCardOverHttp),
 * pour que la vérification fonctionne même si le backend est indisponible.
 */

/** Réponse de GET /models?search= (snake_case, comme toutes les réponses du backend). */
interface ModelSummaryDto {
  model_id: number
  name: string
  version: string
  weights_sha256: string
  deprecated: boolean
}

interface ErrorDto {
  detail?: unknown
  issues?: { field: string; message: string }[]
}

export function createHttpApi(baseUrl: string): ApiService {
  const base = baseUrl.replace(/\/+$/, '')

  /** Appel JSON ; convertit les erreurs réseau et HTTP en ApiError. */
  async function request<T>(path: string, init: RequestInit = {}, kind?: CardKind): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${base}${path}`, {
        ...init,
        headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      })
    } catch (error) {
      throw new ApiError(
        'NETWORK_ERROR',
        text(`Backend injoignable (${base}). Est-il démarré ?`, `Backend unreachable (${base}). Is it running?`),
        { cause: error },
      )
    }
    if (response.ok) return (await response.json()) as T

    const body = (await response.json().catch(() => ({}))) as ErrorDto
    const detail =
      typeof body.detail === 'string'
        ? backendText(body.detail)
        : text(`Le backend a répondu ${response.status}.`, `The backend answered ${response.status}.`)
    if (response.status === 422) {
      const issues: ValidationIssue[] = (body.issues ?? []).map((i) => ({
        field: kind ? formField(kind, i.field) : i.field,
        message: backendText(i.message),
      }))
      throw new ApiError('VALIDATION_ERROR', detail, { status: 422, issues })
    }
    if (response.status === 404) throw new ApiError('NOT_FOUND', detail, { status: 404 })
    throw new ApiError('SERVER_ERROR', detail, { status: response.status })
  }

  const post = <T>(path: string, body: unknown, kind: CardKind) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }, kind)

  return {
    async generateDatasetCard(input) {
      const { card, json } = await post<GeneratedCard<DatasetCard>>(
        '/cards/dataset/generate', datasetCardFields(input), 'dataset',
      )
      return { card, json }
    },

    async generateModelCard(input) {
      const { card, json } = await post<GeneratedCard<ModelCard>>(
        '/cards/model/generate', modelCardFields(input), 'model',
      )
      return { card, json }
    },

    async searchModels(query): Promise<ModelSummary[]> {
      const list = await request<ModelSummaryDto[]>(`/models?search=${encodeURIComponent(query.trim())}`)
      return list.map((m) => ({
        id: BigInt(m.model_id),
        name: m.name,
        version: m.version,
        weightsHash: m.weights_sha256 as Bytes32Hex,
        deprecated: m.deprecated,
      }))
    },

    fetchCard: fetchCardOverHttp,
  }
}
