import type { Bytes32Hex } from '../lib/hash.ts'

/*
 * Backend FastAPI : types et interface du service.
 * Les pages ne dépendent que de `ApiService` ; l'implémentation (mock ou HTTP)
 * est choisie dans src/services/index.ts.
 *
 * Endpoints décrits dans CLAUDE.md (à confirmer avec l'équipe backend) :
 *   POST /cards/dataset/generate, POST /cards/model/generate, GET /models?search=...
 * Le contenu exact des cards est une proposition à valider avec le backend.
 */

export interface DatasetCardInput {
  name: string
  description: string
  license: string
  /** Provenance des données (URL, organisme...). */
  source?: string
  /** SHA-256 du fichier de données, calculé dans le navigateur. */
  dataHash: Bytes32Hex
}

export interface ModelCardInput {
  name: string
  version: string
  description: string
  license: string
  intendedUse?: string
  limitations?: string
  /** SHA-256 du fichier de poids, calculé dans le navigateur. */
  weightsHash: Bytes32Hex
  /** SHA-256 du dataset d'entraînement, s'il est connu. */
  datasetHash?: Bytes32Hex
}

interface CardMetadata {
  schemaVersion: string
  /** Date ISO 8601 de génération par le backend. */
  generatedAt: string
}

export interface DatasetCard extends DatasetCardInput, CardMetadata {
  kind: 'dataset'
}

export interface ModelCard extends ModelCardInput, CardMetadata {
  kind: 'model'
}

export interface GeneratedCard<T> {
  /** Card validée par le backend. */
  card: T
  /**
   * Texte JSON exact de la card, tel qu'il est servi à `uri`.
   * C'est CE texte qu'on hache (sha256Text) pour obtenir le cardHash.
   */
  json: string
  /** URL où la card est publiée (devient le cardURI enregistré sur la blockchain). */
  uri: string
}

/** Résultat de GET /models?search=... */
export interface ModelSummary {
  id: bigint
  name: string
  version: string
  weightsHash: Bytes32Hex
  deprecated: boolean
}

export interface ApiService {
  generateDatasetCard(input: DatasetCardInput): Promise<GeneratedCard<DatasetCard>>
  generateModelCard(input: ModelCardInput): Promise<GeneratedCard<ModelCard>>
  /** Recherche par nom, version ou hash. Requête vide = tous les modèles. */
  searchModels(query: string): Promise<ModelSummary[]>
  /**
   * Télécharge le texte brut d'une card depuis son cardURI, pour le re-hacher
   * et le comparer au cardHash enregistré.
   */
  fetchCard(uri: string): Promise<string>
}

export type ApiErrorCode =
  /** Serveur injoignable ou requête bloquée (CORS). */
  | 'NETWORK_ERROR'
  /** 404 : card ou ressource introuvable. */
  | 'NOT_FOUND'
  /** 422 : la card ne respecte pas le schéma attendu, voir `issues`. */
  | 'VALIDATION_ERROR'
  /** 5xx ou réponse inattendue. */
  | 'SERVER_ERROR'

export interface ValidationIssue {
  /** Nom du champ concerné, tel que dans DatasetCardInput / ModelCardInput. */
  field: string
  message: string
}

export class ApiError extends Error {
  readonly code: ApiErrorCode
  /** Statut HTTP, si une réponse a été reçue. */
  readonly status?: number
  readonly issues: ValidationIssue[]

  constructor(
    code: ApiErrorCode,
    message: string,
    options: { status?: number; issues?: ValidationIssue[]; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.code = code
    this.status = options.status
    this.issues = options.issues ?? []
  }
}
