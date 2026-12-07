import {
  BrowserProvider,
  Contract,
  EventLog,
  Interface,
  isError,
  type ContractTransactionReceipt,
  type ContractTransactionResponse,
  type DeferredTopicFilter,
  type Provider,
} from 'ethers'
import abi from '../contracts/ModelRegistry.json'
import type { Bytes32Hex } from '../lib/hash.ts'
import { errorText, sameText, text } from '../lib/i18n.ts'
import { SEPOLIA_CHAIN_ID } from '../lib/network.ts'
import type { ModelSummary } from './api.ts'
import {
  RegistryError,
  WRITE_REFUSED,
  assertBytes32,
  assertId,
  revertError,
  type Address,
  type AttestationRecord,
  type DatasetRecord,
  type ModelRecord,
  type RegisterResult,
  type RegistryService,
  type TxHash,
  type TxResult,
  type WriteOptions,
} from './registry.ts'
import { firstAccount, parseChainId, type Eip1193Provider } from './wallet.ts'

/*
 * Implémentation réelle de RegistryService avec ethers v6.
 *
 * - Lectures : `readProvider` (JsonRpcProvider sur VITE_RPC_URL). Aucun portefeuille requis :
 *   la vérification fonctionne sans MetaMask.
 * - Écritures : transaction signée par MetaMask (BrowserProvider + signer), puis attente du
 *   minage. L'ID créé est lu dans l'événement du reçu (DatasetRegistered / ModelRegistered).
 * - Le contrat ne stocke ni le hash de la transaction d'enregistrement ni le motif de
 *   dépréciation : ils sont lus dans les événements, à partir du bloc de déploiement. Si le
 *   nœud RPC refuse la recherche (plage trop grande...), ils valent null / '' : l'affichage
 *   se dégrade sans bloquer la vérification.
 */

export interface EthersRegistryOptions {
  /** Adresse du contrat ModelRegistry. */
  address: string
  /** Provider de lecture seule. */
  readProvider: Provider
  /** Bloc de déploiement du contrat : début des recherches d'événements. */
  deployBlock: number
  /** Portefeuille injecté (MetaMask) pour les écritures ; null s'il est absent. */
  getWallet: () => Eip1193Provider | null
}

/** Interface ABI : encode les appels et décode réponses, erreurs et événements. */
const registryInterface = new Interface(abi)

/**
 * Convertit une erreur ethers / MetaMask en RegistryError avec un message lisible.
 * Exportée pour les tests.
 */
export function toRegistryError(error: unknown): RegistryError {
  if (error instanceof RegistryError) return error
  if (isError(error, 'ACTION_REJECTED')) {
    return new RegistryError('ACTION_REJECTED', WRITE_REFUSED.rejected, { cause: error })
  }
  if (isError(error, 'CALL_EXCEPTION')) {
    // `reason` pour un require("...") ; `revert.name` pour une erreur personnalisée (AccessControl).
    const reason = error.reason ?? error.revert?.name
    if (reason) return revertError(reason, error)
    return new RegistryError(
      'CONTRACT_REVERT',
      text('Transaction rejetée par le contrat.', 'Transaction rejected by the contract.'),
      { cause: error },
    )
  }
  if (isError(error, 'INSUFFICIENT_FUNDS')) {
    return new RegistryError(
      'RPC_ERROR',
      text(
        'Solde insuffisant pour payer les frais (gas) en SepoliaETH.',
        'Not enough SepoliaETH to pay the transaction fee (gas).',
      ),
      { cause: error },
    )
  }
  const code = (error as { code?: unknown } | null)?.code
  if (code === 4001) {
    return new RegistryError('ACTION_REJECTED', WRITE_REFUSED.rejected, { cause: error })
  }
  const shortMessage = (error as { shortMessage?: string } | null)?.shortMessage
  const detail = shortMessage === undefined ? errorText(error) : sameText(shortMessage)
  return new RegistryError(
    'RPC_ERROR',
    text(
      `Erreur de communication avec la blockchain : ${detail.fr}`,
      `Could not communicate with the blockchain: ${detail.en}`,
    ),
    { cause: error },
  )
}

/** true si l'erreur est le revert attendu d'un ID inexistant ("unknown model" / "unknown dataset"). */
function isUnknownId(error: unknown): boolean {
  return isError(error, 'CALL_EXCEPTION') && (error.reason === 'unknown model' || error.reason === 'unknown dataset')
}

/** Horodatage du bloc (secondes, bigint) → Date. */
const toDate = (seconds: bigint): Date => new Date(Number(seconds) * 1000)

/** Les getters du contrat renvoient des adresses au format checksum (casse mixte). */
const toAddress = (value: string): Address => value as Address

/** Les bytes32 sont renvoyés en hex minuscule : directement au format Bytes32Hex. */
const toHash = (value: string): Bytes32Hex => value.toLowerCase() as Bytes32Hex

export function createEthersRegistry(options: EthersRegistryOptions): RegistryService {
  const { address, readProvider, deployBlock, getWallet } = options
  const reader = new Contract(address, registryInterface, readProvider)

  /** Exécute une lecture en convertissant les erreurs. */
  async function read<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call()
    } catch (error) {
      throw toRegistryError(error)
    }
  }

  /** Premier événement correspondant au filtre, ou null (aucun, ou recherche refusée par le RPC). */
  async function findEvent(filter: DeferredTopicFilter) {
    try {
      const [event] = await reader.queryFilter(filter, deployBlock, 'latest')
      return event ?? null
    } catch {
      return null
    }
  }

  /** Contrat connecté au compte MetaMask, après vérification du compte et du réseau. */
  async function writer(): Promise<Contract> {
    const wallet = getWallet()
    if (!wallet) {
      throw new RegistryError(
        'NO_WALLET',
        text("MetaMask n'est pas installé : impossible de signer.", 'MetaMask is not installed: signing is not possible.'),
      )
    }
    let account: Address | null
    let chainId: number | null
    try {
      account = firstAccount(await wallet.request({ method: 'eth_accounts' }))
      chainId = parseChainId(await wallet.request({ method: 'eth_chainId' }))
    } catch (error) {
      throw toRegistryError(error)
    }
    if (!account) throw new RegistryError('NO_WALLET', WRITE_REFUSED.noAccount)
    if (chainId !== SEPOLIA_CHAIN_ID) {
      throw new RegistryError('WRONG_NETWORK', WRITE_REFUSED.wrongNetwork)
    }
    const signer = await new BrowserProvider(wallet).getSigner(account)
    return reader.connect(signer) as Contract
  }

  /**
   * Envoie une transaction : signature dans MetaMask (ethers simule d'abord l'appel, ce qui
   * fait remonter un revert avant même la signature), puis attente du minage.
   */
  async function transact(
    send: (contract: Contract) => Promise<ContractTransactionResponse>,
    writeOptions: WriteOptions,
  ): Promise<{ txHash: TxHash; receipt: ContractTransactionReceipt }> {
    const contract = await writer()
    try {
      const tx = await send(contract)
      const txHash = tx.hash as TxHash
      writeOptions.onSubmitted?.(txHash)
      const receipt = await tx.wait() // lève CALL_EXCEPTION si la transaction échoue au minage
      if (!receipt) {
        throw new RegistryError('RPC_ERROR', text('Reçu de transaction introuvable.', 'Transaction receipt not found.'))
      }
      return { txHash, receipt }
    } catch (error) {
      throw toRegistryError(error)
    }
  }

  /** ID créé, lu dans l'événement `eventName` du reçu. */
  function idFromReceipt(receipt: ContractTransactionReceipt, eventName: string): bigint {
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== address.toLowerCase()) continue
      const parsed = registryInterface.parseLog(log)
      if (parsed?.name === eventName) return parsed.args.id as bigint
    }
    throw new RegistryError(
      'RPC_ERROR',
      text(
        `Événement ${eventName} absent du reçu de transaction.`,
        `Event ${eventName} is missing from the transaction receipt.`,
      ),
    )
  }

  return {
    async verifyModel(weightsHash) {
      assertBytes32(weightsHash, 'weightsHash')
      return read(() => reader.verifyModel(weightsHash) as Promise<bigint>)
    },

    async datasetIdByHash(dataHash) {
      assertBytes32(dataHash, 'dataHash')
      return read(() => reader.datasetIdByHash(dataHash) as Promise<bigint>)
    },

    async getModel(id): Promise<ModelRecord | null> {
      if (id <= 0n) return null
      let m
      try {
        m = await reader.getModel(id)
      } catch (error) {
        if (isUnknownId(error)) return null
        throw toRegistryError(error)
      }
      const [registered, deprecated] = await Promise.all([
        findEvent(reader.filters.ModelRegistered(id)),
        m.deprecated ? findEvent(reader.filters.ModelDeprecated(id)) : null,
      ])
      return {
        id,
        weightsHash: toHash(m.weightsHash),
        cardHash: toHash(m.cardHash),
        cardURI: m.cardURI,
        name: m.name,
        version: m.version,
        datasetId: m.datasetId,
        parentId: m.parentId,
        creator: toAddress(m.creator),
        registeredAt: toDate(m.timestamp),
        registrationTx: registered ? (registered.transactionHash as TxHash) : null,
        deprecated: m.deprecated,
        deprecationReason: deprecated instanceof EventLog ? String(deprecated.args.reason) : '',
      }
    },

    async getModels(): Promise<ModelSummary[]> {
      return read(async () => {
        // Les IDs se suivent de 1 à modelCount : on lit chaque modèle, en parallèle.
        const count = Number(await reader.modelCount())
        const ids = Array.from({ length: count }, (_, index) => BigInt(index + 1))
        return Promise.all(
          ids.map(async (id) => {
            const m = await reader.getModel(id)
            return { id, name: m.name, version: m.version, weightsHash: toHash(m.weightsHash), deprecated: m.deprecated }
          }),
        )
      })
    },

    async getDataset(id): Promise<DatasetRecord | null> {
      if (id <= 0n) return null
      let d
      try {
        d = await reader.getDataset(id)
      } catch (error) {
        if (isUnknownId(error)) return null
        throw toRegistryError(error)
      }
      const registered = await findEvent(reader.filters.DatasetRegistered(id))
      return {
        id,
        dataHash: toHash(d.dataHash),
        cardHash: toHash(d.cardHash),
        cardURI: d.cardURI,
        name: d.name,
        creator: toAddress(d.creator),
        registeredAt: toDate(d.timestamp),
        registrationTx: registered ? (registered.transactionHash as TxHash) : null,
      }
    },

    async getAttestations(modelId): Promise<AttestationRecord[]> {
      if (modelId <= 0n) return []
      let list
      try {
        list = await reader.getAttestations(modelId)
      } catch (error) {
        if (isUnknownId(error)) return []
        throw toRegistryError(error)
      }
      return Array.from(list, (a: { auditor: string; reportHash: string; reportURI: string; timestamp: bigint }) => ({
        auditor: toAddress(a.auditor),
        reportHash: toHash(a.reportHash),
        reportURI: a.reportURI,
        attestedAt: toDate(a.timestamp),
      }))
    },

    async registerDataset(input, writeOptions: WriteOptions = {}): Promise<RegisterResult> {
      assertBytes32(input.dataHash, 'dataHash')
      assertBytes32(input.cardHash, 'cardHash')
      const { txHash, receipt } = await transact(
        (c) => c.registerDataset(input.dataHash, input.cardHash, input.cardURI, input.name),
        writeOptions,
      )
      return { txHash, id: idFromReceipt(receipt, 'DatasetRegistered') }
    },

    async registerModel(input, writeOptions: WriteOptions = {}): Promise<RegisterResult> {
      const datasetId = input.datasetId ?? 0n
      const parentId = input.parentId ?? 0n
      assertBytes32(input.weightsHash, 'weightsHash')
      assertBytes32(input.cardHash, 'cardHash')
      assertId(datasetId, 'datasetId')
      assertId(parentId, 'parentId')
      const { txHash, receipt } = await transact(
        (c) =>
          c.registerModel(
            input.weightsHash, input.cardHash, input.cardURI, input.name, input.version, datasetId, parentId,
          ),
        writeOptions,
      )
      return { txHash, id: idFromReceipt(receipt, 'ModelRegistered') }
    },

    async deprecate(modelId, reason, writeOptions: WriteOptions = {}): Promise<TxResult> {
      const { txHash } = await transact((c) => c.deprecate(modelId, reason), writeOptions)
      return { txHash }
    },
  }
}
