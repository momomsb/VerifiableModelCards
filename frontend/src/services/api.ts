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
  /** ID du dataset dans le registre, s'il est déjà enregistré. */
  datasetId?: bigint
  /** SHA-256 du dataset d'entraînement, s'il est connu. */
  datasetHash?: Bytes32Hex
}

/*
 * Cards telles qu'elles sont publiées (JSON, clés en snake_case comme côté FastAPI).
 * Les champs optionnels absents valent null.
 */

export interface DatasetCard {
  kind: 'dataset'
  schema_version: string
  /** Date ISO 8601 de génération par le backend. */
  generated_at: string
  name: string
  description: string
  license: string
  source: string | null
  data_sha256: Bytes32Hex
}

export interface ModelCard {
  kind: 'model'
  schema_version: string
  /** Date ISO 8601 de génération par le backend. */
  generated_at: string
  name: string
  version: string
  description: string
  license: string
  intended_use: string | null
  limitations: string | null
  weights_sha256: Bytes32Hex
  /**
   * ID du dataset dans le registre. null si le dataset est enregistré en même temps que
   * le modèle (son ID n'existe pas encore) : le lien fiable est alors le datasetId on-chain.
   */
  dataset_id: number | null
  dataset_sha256: Bytes32Hex | null
}

export interface GeneratedCard<T> {
  /** Card validée par le backend. */
  card: T
  /**
   * Texte JSON exact de la card : c'est le contenu du fichier que l'utilisateur télécharge
   * puis publie, et c'est CE texte qu'on hache (sha256Text) pour obtenir le cardHash.
   */
  json: string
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
  /** Valide et met en forme la card ; c'est ensuite l'utilisateur qui la publie (GitHub, IPFS...). */
  generateDatasetCard(input: DatasetCardInput): Promise<GeneratedCard<DatasetCard>>
  generateModelCard(input: ModelCardInput): Promise<GeneratedCard<ModelCard>>
  /** Recherche par nom, version ou hash. Requête vide = tous les modèles. */
  searchModels(query: string): Promise<ModelSummary[]>
  /**
   * Télécharge le texte brut d'une card depuis son cardURI (https://, ipfs://), pour le
   * re-hacher et le comparer au cardHash attendu.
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
