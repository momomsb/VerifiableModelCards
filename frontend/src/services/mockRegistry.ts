import { bufferToHex, type Bytes32Hex } from '../lib/hash.ts'
import { SEPOLIA_CHAIN_ID } from '../lib/network.ts'
import {
  CONTRACT_REVERT,
  NO_ID,
  RegistryError,
  ZERO_HASH,
  assertBytes32,
  assertId,
  revertError,
  type Address,
  type AttestationRecord,
  type DatasetRecord,
  type ModelRecord,
  type RegisterDatasetInput,
  type RegisterModelInput,
  type RegisterResult,
  type RegistryService,
  type TxHash,
  type TxResult,
  type WriteOptions,
} from './registry.ts'

/*
 * Implémentation factice du contrat ModelRegistry, en mémoire (perdue au rechargement).
 * Simule : IDs à partir de 1, horodatage, msg.sender, refus de signature et reverts.
 * Les règles et les raisons de revert reproduisent celles du vrai contrat
 * (contracts/ModelRegistry.sol), dans le même ordre de vérification.
 */

/** Compte utilisé par défaut comme msg.sender. */
export const MOCK_ACCOUNT: Address = '0xa11ce00000000000000000000000000000000001'

export interface MockRegistryOptions {
  /** msg.sender initial. null = aucun portefeuille connecté. Défaut : MOCK_ACCOUNT. */
  sender?: Address | null
  /** Réseau simulé du portefeuille. Défaut : Sepolia. */
  chainId?: number | null
  /** Latence simulée (ms) des appels RPC et du minage. Défaut : 0. */
  latencyMs?: number
  /** Horloge utilisée pour `registeredAt`. Défaut : la date courante. */
  now?: () => Date
  /** Enregistrements présents dès le départ (IDs 1, 2, 3... contigus). */
  initial?: {
    datasets?: DatasetRecord[]
    models?: ModelRecord[]
    attestations?: (AttestationRecord & { modelId: bigint })[]
  }
}

/** RegistryService + commandes de pilotage réservées au mode mock. */
export interface MockRegistry extends RegistryService {
  /** Change le compte simulé (null = déconnecté). */
  setSender(sender: Address | null): void
  getSender(): Address | null
  /** Change le réseau simulé : hors Sepolia, les écritures échouent (WRONG_NETWORK). */
  setChainId(chainId: number | null): void
  /** La prochaine écriture échouera comme si l'utilisateur refusait la signature MetaMask. */
  rejectNextWrite(): void
  listDatasets(): DatasetRecord[]
  listModels(): ModelRecord[]
}

/** Raisons de revert du mock : celles du vrai contrat (voir CONTRACT_REVERT). */
export const MOCK_REVERT = {
  zeroHash: CONTRACT_REVERT.nullHash,
  missingMetadata: CONTRACT_REVERT.missingMetadata,
  datasetAlreadyRegistered: CONTRACT_REVERT.datasetAlreadyRegistered,
  modelAlreadyRegistered: CONTRACT_REVERT.modelAlreadyRegistered,
  datasetNotFound: CONTRACT_REVERT.unknownDataset,
  parentNotFound: CONTRACT_REVERT.unknownParent,
  modelNotFound: CONTRACT_REVERT.unknownModel,
  notCreator: CONTRACT_REVERT.notCreator,
  alreadyDeprecated: CONTRACT_REVERT.alreadyDeprecated,
} as const

const revert = (reason: string) => revertError(reason)

function sameAddress(a: Address, b: Address): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

function randomTxHash(): TxHash {
  return bufferToHex(crypto.getRandomValues(new Uint8Array(32)).buffer)
}

export function createMockRegistry(options: MockRegistryOptions = {}): MockRegistry {
  const latencyMs = options.latencyMs ?? 0
  const now = options.now ?? (() => new Date())
  let sender: Address | null = options.sender === undefined ? MOCK_ACCOUNT : options.sender
  let chainId: number | null = options.chainId === undefined ? SEPOLIA_CHAIN_ID : options.chainId
  let rejectNext = false

  // État du « contrat ».
  const datasets = new Map<bigint, DatasetRecord>()
  const models = new Map<bigint, ModelRecord>()
  const datasetIds = new Map<Bytes32Hex, bigint>() // dataHash -> id
  const modelIds = new Map<Bytes32Hex, bigint>() // weightsHash -> id
  const attestations = new Map<bigint, AttestationRecord[]>() // modelId -> attestations

  for (const record of options.initial?.datasets ?? []) {
    datasets.set(record.id, structuredClone(record))
    datasetIds.set(record.dataHash, record.id)
  }
  for (const record of options.initial?.models ?? []) {
    models.set(record.id, structuredClone(record))
    modelIds.set(record.weightsHash, record.id)
  }
  for (const { modelId, ...record } of options.initial?.attestations ?? []) {
    attestations.set(modelId, [...(attestations.get(modelId) ?? []), structuredClone(record)])
  }

  function wait(): Promise<void> {
    return latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve()
  }

  /**
   * Déroulé d'une transaction, dans l'ordre où ethers + MetaMask échouent :
   * portefeuille → estimation du gaz (revert) → signature (refus) → envoi → minage.
   * `check` est rejoué au minage : deux transactions concurrentes sur le même hash
   * donnent un revert pour la seconde, comme sur la vraie chaîne.
   */
  async function transact<T>(
    check: (from: Address) => void,
    apply: (from: Address, txHash: TxHash) => T,
    writeOptions: WriteOptions,
  ): Promise<T & TxResult> {
    await wait()
    const from = sender
    if (from === null) {
      throw new RegistryError('NO_WALLET', 'Aucun compte connecté : connectez MetaMask.')
    }
    if (chainId !== SEPOLIA_CHAIN_ID) {
      throw new RegistryError('WRONG_NETWORK', 'Mauvais réseau : passez sur Sepolia pour publier.')
    }
    check(from)
    if (rejectNext) {
      rejectNext = false
      throw new RegistryError('ACTION_REJECTED', 'Transaction refusée dans MetaMask.')
    }
    const txHash = randomTxHash()
    writeOptions.onSubmitted?.(txHash)
    await wait()
    check(from)
    return { ...apply(from, txHash), txHash }
  }

  async function read<T>(fn: () => T): Promise<T> {
    await wait()
    return structuredClone(fn())
  }

  return {
    async verifyModel(weightsHash) {
      assertBytes32(weightsHash, 'weightsHash')
      return read(() => modelIds.get(weightsHash) ?? NO_ID)
    },

    async getModel(id) {
      return read(() => models.get(id) ?? null)
    },

    async getModels() {
      return read(() =>
        [...models.values()].map(({ id, name, version, weightsHash, deprecated }) => ({
          id,
          name,
          version,
          weightsHash,
          deprecated,
        })),
      )
    },

    async getDataset(id) {
      return read(() => datasets.get(id) ?? null)
    },

    async datasetIdByHash(dataHash) {
      assertBytes32(dataHash, 'dataHash')
      return read(() => datasetIds.get(dataHash) ?? NO_ID)
    },

    async getAttestations(modelId) {
      return read(() => attestations.get(modelId) ?? [])
    },

    async registerDataset(input: RegisterDatasetInput, writeOptions: WriteOptions = {}): Promise<RegisterResult> {
      assertBytes32(input.dataHash, 'dataHash')
      assertBytes32(input.cardHash, 'cardHash')
      return transact(
        () => {
          if (input.dataHash === ZERO_HASH || input.cardHash === ZERO_HASH) throw revert(MOCK_REVERT.zeroHash)
          if (datasetIds.has(input.dataHash)) throw revert(MOCK_REVERT.datasetAlreadyRegistered)
          if (input.name === '' || input.cardURI === '') throw revert(MOCK_REVERT.missingMetadata)
        },
        (from, txHash) => {
          const id = BigInt(datasets.size + 1)
          datasets.set(id, {
            id,
            dataHash: input.dataHash,
            cardHash: input.cardHash,
            cardURI: input.cardURI,
            name: input.name,
            creator: from,
            registeredAt: now(),
            registrationTx: txHash,
          })
          datasetIds.set(input.dataHash, id)
          return { id }
        },
        writeOptions,
      )
    },

    async registerModel(input: RegisterModelInput, writeOptions: WriteOptions = {}): Promise<RegisterResult> {
      const datasetId = input.datasetId ?? NO_ID
      const parentId = input.parentId ?? NO_ID
      assertBytes32(input.weightsHash, 'weightsHash')
      assertBytes32(input.cardHash, 'cardHash')
      assertId(datasetId, 'datasetId')
      assertId(parentId, 'parentId')
      return transact(
        () => {
          if (input.weightsHash === ZERO_HASH || input.cardHash === ZERO_HASH) throw revert(MOCK_REVERT.zeroHash)
          if (modelIds.has(input.weightsHash)) throw revert(MOCK_REVERT.modelAlreadyRegistered)
          if (!datasets.has(datasetId)) throw revert(MOCK_REVERT.datasetNotFound) // datasetId 0 refusé aussi
          if (parentId !== NO_ID && !models.has(parentId)) throw revert(MOCK_REVERT.parentNotFound)
          if (input.name === '' || input.cardURI === '') throw revert(MOCK_REVERT.missingMetadata)
        },
        (from, txHash) => {
          const id = BigInt(models.size + 1)
          models.set(id, {
            id,
            weightsHash: input.weightsHash,
            cardHash: input.cardHash,
            cardURI: input.cardURI,
            name: input.name,
            version: input.version,
            datasetId,
            parentId,
            creator: from,
            registeredAt: now(),
            registrationTx: txHash,
            deprecated: false,
            deprecationReason: '',
          })
          modelIds.set(input.weightsHash, id)
          return { id }
        },
        writeOptions,
      )
    },

    async deprecate(modelId, reason, writeOptions: WriteOptions = {}): Promise<TxResult> {
      return transact(
        (from) => {
          const model = models.get(modelId)
          if (!model) throw revert(MOCK_REVERT.modelNotFound)
          if (!sameAddress(model.creator, from)) throw revert(MOCK_REVERT.notCreator)
          if (model.deprecated) throw revert(MOCK_REVERT.alreadyDeprecated)
        },
        () => {
          const model = models.get(modelId)!
          models.set(modelId, { ...model, deprecated: true, deprecationReason: reason })
          return {}
        },
        writeOptions,
      )
    },

    setSender(next) {
      sender = next
    },

    getSender() {
      return sender
    },

    setChainId(next) {
      chainId = next
    },

    rejectNextWrite() {
      rejectNext = true
    },

    listDatasets() {
      return structuredClone([...datasets.values()])
    },

    listModels() {
      return structuredClone([...models.values()])
    },
  }
}
