import { isBytes32Hex, type Bytes32Hex } from '../lib/hash.ts'
import { LocalizedError, sameText, text, type Localized } from '../lib/i18n.ts'
import type { ModelSummary } from './api.ts'

/*
 * Contrat ModelRegistry (Sepolia) : types et interface du service.
 * Les pages ne dépendent que de `RegistryService` ; l'implémentation (mock ou ethers)
 * est choisie dans src/services/index.ts.
 *
 * Interface du contrat décrite dans contracts/API_REFERENCE.md.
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

/** Attestation d'un auditeur (rôle AUDITOR_ROLE) sur un modèle. */
export interface AttestationRecord {
  auditor: Address
  /** SHA-256 du rapport d'audit. */
  reportHash: Bytes32Hex
  reportURI: string
  attestedAt: Date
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
  /** Dataset source : obligatoire pour le contrat (ID ≥ 1 existant, sinon revert « unknown dataset »). */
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
  /** Résumé de tous les modèles, par ID croissant. Lu dans le contrat, sans backend ni événements. */
  getModels(): Promise<ModelSummary[]>
  /** null si l'ID n'existe pas. */
  getDataset(id: bigint): Promise<DatasetRecord | null>
  /** ID du dataset dont les données ont ce hash, 0n si inconnu. */
  datasetIdByHash(dataHash: Bytes32Hex): Promise<bigint>
  /** Attestations du modèle, de la plus ancienne à la plus récente. [] si l'ID n'existe pas. */
  getAttestations(modelId: bigint): Promise<AttestationRecord[]>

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

export class RegistryError extends LocalizedError {
  readonly code: RegistryErrorCode
  /** Raison du revert renvoyée par le contrat (code CONTRACT_REVERT). */
  readonly reason?: string

  constructor(
    code: RegistryErrorCode,
    message: Localized,
    options: { reason?: string; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'RegistryError'
    this.code = code
    this.reason = options.reason
  }
}

/** Refus d'écriture communs au vrai contrat et au mock. */
export const WRITE_REFUSED = {
  noAccount: text('Aucun compte connecté : connectez MetaMask.', 'No account connected: connect MetaMask.'),
  wrongNetwork: text('Mauvais réseau : passez sur Sepolia pour publier.', 'Wrong network: switch to Sepolia to publish.'),
  rejected: text('Transaction refusée dans MetaMask.', 'Transaction rejected in MetaMask.'),
} as const

/**
 * Raisons de revert du contrat ModelRegistry (require), telles que renvoyées par la chaîne.
 * Voir contracts/API_REFERENCE.md. Le mock renvoie exactement les mêmes.
 */
export const CONTRACT_REVERT = {
  nullHash: 'null hash',
  datasetAlreadyRegistered: 'dataset already registered',
  modelAlreadyRegistered: 'model already registered',
  unknownDataset: 'unknown dataset',
  unknownParent: 'unknown parent',
  missingMetadata: 'missing metadata',
  unknownModel: 'unknown model',
  notCreator: 'not creator',
  alreadyDeprecated: 'already deprecated',
  missingReport: 'missing report',
  /** Erreur personnalisée d'OpenZeppelin AccessControl (rôle manquant). */
  unauthorized: 'AccessControlUnauthorizedAccount',
} as const

const REVERT_MESSAGES: Record<string, Localized> = {
  [CONTRACT_REVERT.nullHash]: text('empreinte nulle', 'the fingerprint is null'),
  [CONTRACT_REVERT.datasetAlreadyRegistered]: text('ce dataset est déjà enregistré', 'this dataset is already registered'),
  [CONTRACT_REVERT.modelAlreadyRegistered]: text(
    'ce fichier de poids est déjà enregistré',
    'this weights file is already registered',
  ),
  [CONTRACT_REVERT.unknownDataset]: text("le dataset lié n'existe pas", 'the linked dataset does not exist'),
  [CONTRACT_REVERT.unknownParent]: text("le modèle parent n'existe pas", 'the parent model does not exist'),
  [CONTRACT_REVERT.missingMetadata]: text('nom ou adresse de la card manquant', 'the name or the card address is missing'),
  [CONTRACT_REVERT.unknownModel]: text("ce modèle n'existe pas", 'this model does not exist'),
  [CONTRACT_REVERT.notCreator]: text(
    'seul le créateur du modèle peut le déprécier',
    'only the creator of the model can deprecate it',
  ),
  [CONTRACT_REVERT.alreadyDeprecated]: text('ce modèle est déjà déprécié', 'this model is already deprecated'),
  [CONTRACT_REVERT.missingReport]: text("rapport d'audit manquant", 'the audit report is missing'),
  [CONTRACT_REVERT.unauthorized]: text('ce compte ne possède pas le rôle requis', 'this account does not have the required role'),
}

/** Erreur CONTRACT_REVERT avec un message lisible ; `reason` garde la raison brute du contrat. */
export function revertError(reason: string, cause?: unknown): RegistryError {
  const why = REVERT_MESSAGES[reason] ?? sameText(reason)
  return new RegistryError(
    'CONTRACT_REVERT',
    text(`Transaction rejetée par le contrat : ${why.fr}.`, `Transaction rejected by the contract: ${why.en}.`),
    { reason, cause },
  )
}

/** Lève INVALID_INPUT si `value` n'est pas un bytes32 ("0x" + 64 hex minuscules). */
export function assertBytes32(value: string, field: string): asserts value is Bytes32Hex {
  if (!isBytes32Hex(value)) {
    throw new RegistryError(
      'INVALID_INPUT',
      text(
        `${field} doit être un hash bytes32 : "0x" suivi de 64 caractères hexadécimaux minuscules.`,
        `${field} must be a bytes32 hash: "0x" followed by 64 lowercase hexadecimal characters.`,
      ),
    )
  }
}

/** Lève INVALID_INPUT si `value` n'est pas un identifiant valide (entier ≥ 0). */
export function assertId(value: bigint, field: string): void {
  if (value < 0n) {
    throw new RegistryError(
      'INVALID_INPUT',
      text(`${field} doit être un entier positif ou nul.`, `${field} must be zero or a positive integer.`),
    )
  }
}
