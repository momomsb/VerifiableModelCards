import { isBytes32Hex, type Bytes32Hex } from '../lib/hash.ts'

/*
 * Contrat ModelRegistry (Sepolia) : types et interface du service.
 * Les pages ne dépendent que de `RegistryService` ; l'implémentation (mock ou ethers)
 * est choisie dans src/services/index.ts.
 *
 * Interface du contrat décrite dans CLAUDE.md (à confirmer avec l'équipe smart contract).
 */

/** Adresse Ethereum : "0x" + 40 caractères hexadécimaux. */
export type Address = `0x${string}`

/** Hash de transaction (32 octets, même format que bytes32). */
export type TxHash = Bytes32Hex

/** Les identifiants commencent à 1 ; 0 signifie « absent ». */
export const NO_ID = 0n

/** bytes32 nul, refusé par le contrat. */
export const ZERO_HASH: Bytes32Hex = `0x${'0'.repeat(64)}`

export interface DatasetRecord {
  id: bigint
  dataHash: Bytes32Hex
  cardHash: Bytes32Hex
  cardURI: string
  name: string
  /** msg.sender lors de l'enregistrement. */
  creator: Address
  /** Horodatage du bloc d'enregistrement. */
  registeredAt: Date
  /** Transaction d'enregistrement (lue dans l'event DatasetRegistered), null si introuvable. */
  registrationTx: TxHash | null
}

export interface ModelRecord {
  id: bigint
  weightsHash: Bytes32Hex
  cardHash: Bytes32Hex
  cardURI: string
  name: string
  version: string
  /** 0n si aucun dataset associé. */
  datasetId: bigint
  /** 0n si le modèle n'a pas de parent. */
  parentId: bigint
  /** msg.sender lors de l'enregistrement : seul lui peut déprécier le modèle. */
  creator: Address
  registeredAt: Date
  /** Transaction d'enregistrement (lue dans l'event ModelRegistered), null si introuvable. */
  registrationTx: TxHash | null
  deprecated: boolean
  /** Chaîne vide tant que le modèle n'est pas déprécié. */
  deprecationReason: string
}

export interface RegisterDatasetInput {
  dataHash: Bytes32Hex
  cardHash: Bytes32Hex
  cardURI: string
  name: string
}

export interface RegisterModelInput {
  weightsHash: Bytes32Hex
  cardHash: Bytes32Hex
  cardURI: string
  name: string
  version: string
  /** Par défaut 0n (aucun dataset). */
  datasetId?: bigint
  /** Par défaut 0n (aucun parent). */
  parentId?: bigint
}

export interface WriteOptions {
  /** Appelé dès que la transaction est signée et envoyée, avant sa confirmation. */
  onSubmitted?: (txHash: TxHash) => void
}

export interface TxResult {
  txHash: TxHash
}

export interface RegisterResult extends TxResult {
  /** ID créé, lu dans l'event du reçu de transaction. */
  id: bigint
}

export interface RegistryService {
  // Lectures : JsonRpcProvider en lecture seule, fonctionnent sans MetaMask.

  /** ID du modèle dont les poids ont ce hash, 0n si inconnu. */
  verifyModel(weightsHash: Bytes32Hex): Promise<bigint>
  /** null si l'ID n'existe pas. */
  getModel(id: bigint): Promise<ModelRecord | null>
  /** null si l'ID n'existe pas. */
  getDataset(id: bigint): Promise<DatasetRecord | null>
  /** ID du dataset dont les données ont ce hash, 0n si inconnu. */
  datasetIdByHash(dataHash: Bytes32Hex): Promise<bigint>

  // Écritures : signées via MetaMask (msg.sender = compte connecté).

  registerDataset(input: RegisterDatasetInput, options?: WriteOptions): Promise<RegisterResult>
  registerModel(input: RegisterModelInput, options?: WriteOptions): Promise<RegisterResult>
  /** Réservé au créateur du modèle. */
  deprecate(modelId: bigint, reason: string, options?: WriteOptions): Promise<TxResult>
}

export type RegistryErrorCode =
  /** MetaMask absent ou aucun compte connecté. */
  | 'NO_WALLET'
  /** Le portefeuille n'est pas sur Sepolia. */
  | 'WRONG_NETWORK'
  /** L'utilisateur a refusé la signature (code ethers ACTION_REJECTED). */
  | 'ACTION_REJECTED'
  /** Le contrat a rejeté la transaction : voir `reason`. */
  | 'CONTRACT_REVERT'
  /** Paramètre invalide détecté avant tout appel au contrat. */
  | 'INVALID_INPUT'
  /** Nœud RPC injoignable ou réponse inattendue. */
  | 'RPC_ERROR'

export class RegistryError extends Error {
  readonly code: RegistryErrorCode
  /** Raison du revert renvoyée par le contrat (code CONTRACT_REVERT). */
  readonly reason?: string

  constructor(
    code: RegistryErrorCode,
    message: string,
    options: { reason?: string; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'RegistryError'
    this.code = code
    this.reason = options.reason
  }
}

/** Lève INVALID_INPUT si `value` n'est pas un bytes32 ("0x" + 64 hex minuscules). */
export function assertBytes32(value: string, field: string): asserts value is Bytes32Hex {
  if (!isBytes32Hex(value)) {
    throw new RegistryError(
      'INVALID_INPUT',
      `${field} doit être un hash bytes32 : "0x" suivi de 64 caractères hexadécimaux minuscules.`,
    )
  }
}

/** Lève INVALID_INPUT si `value` n'est pas un identifiant valide (entier ≥ 0). */
export function assertId(value: bigint, field: string): void {
  if (value < 0n) {
    throw new RegistryError('INVALID_INPUT', `${field} doit être un entier positif ou nul.`)
  }
}
