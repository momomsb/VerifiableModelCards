import type { Bytes32Hex } from '../lib/hash.ts'
import { LocalizedError, type Localized } from '../lib/i18n.ts'

/*
 * Backend FastAPI : types et interface du service.
 * Les pages ne dépendent que de `ApiService` ; l'implémentation (mock ou HTTP)
 * est choisie dans src/services/index.ts.
 *
 * Les cards suivent le schéma JSON du backend (backend/schemas/*.schema.json), qui fait
 * référence. Endpoints : POST /cards/{dataset|model}/generate, GET /models?search=...
 */

/** Champs saisis pour une dataset card (camelCase côté formulaire). */
export interface DatasetCardInput {
  name: string
  /** Provenance des données (URL, organisme...). */
  source: string
  collectionMethod: string
  /** Volumétrie, ex. « 150 lignes, 4 colonnes ». */
  size: string
  license: string
  preprocessing?: string
  /** SHA-256 du fichier de données, calculé dans le navigateur. */
  dataHash: Bytes32Hex
}

/** Métrique d'évaluation du modèle. */
export interface Metric {
  name: string
  value: number
  testSet?: string
}

/** Champs saisis pour une model card (camelCase côté formulaire). */
export interface ModelCardInput {
  name: string
  version: string
  intendedUse: string
  outOfScopeUse?: string
  /** Famille du modèle, ex. RandomForestClassifier. */
  modelType: string
  /** Framework, ex. scikit-learn. */
  framework: string
  /** Nom du fichier de poids, ex. model.pkl. */
  weightsFile: string
  /** SHA-256 du fichier de poids, calculé dans le navigateur. */
  weightsHash: Bytes32Hex
  /** ID du dataset dans le registre, s'il est déjà enregistré. */
  datasetId?: bigint
  /** SHA-256 du dataset d'entraînement. */
  datasetHash: Bytes32Hex
  metrics: Metric[]
  limitations?: string
  license: string
  /** ID du modèle parent (nouvelle version d'un modèle), s'il y en a un. */
  parentId?: bigint
}

/*
 * Cards telles qu'elles sont publiées : JSON en snake_case, clés dans l'ordre du schéma.
 * Les champs optionnels vides sont absents (pas de null).
 */

export interface DatasetCard {
  schema_version: string
  name: string
  source: string
  collection_method: string
  size: string
  license: string
  preprocessing?: string
  data_sha256: Bytes32Hex
}

export interface ModelCard {
  schema_version: string
  name: string
  version: string
  intended_use: string
  out_of_scope_use?: string
  model: {
    type: string
    framework: string
    weights_file: string
    weights_sha256: Bytes32Hex
  }
  training_data: {
    /** Absent si le dataset est enregistré en même temps que le modèle : le lien fiable est alors le datasetId on-chain. */
    dataset_id?: number
    dataset_sha256: Bytes32Hex
  }
  metrics: { name: string; value: number; test_set?: string }[]
  limitations?: string
  license: string
  parent_id?: number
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

/** Résumé d'un modèle : GET /models?search=... et RegistryService.getModels(). */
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
  message: Localized
}

export class ApiError extends LocalizedError {
  readonly code: ApiErrorCode
  /** Statut HTTP, si une réponse a été reçue. */
  readonly status?: number
  readonly issues: ValidationIssue[]

  constructor(
    code: ApiErrorCode,
    message: Localized,
    options: { status?: number; issues?: ValidationIssue[]; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.code = code
    this.status = options.status
    this.issues = options.issues ?? []
  }
}
