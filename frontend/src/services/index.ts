import type { ApiService } from './api.ts'
import { createMockApi, type MockApi } from './mockApi.ts'
import { createMockRegistry, type MockRegistry } from './mockRegistry.ts'
import { MOCK_SEED, createDemoFiles, type DemoFile } from './mockSeed.ts'
import type { Address, RegistryService } from './registry.ts'
import { createWalletStore, type WalletStore } from './wallet.ts'

/*
 * Point d'entrée unique des services pour les pages et hooks :
 *   import { getRegistry, getApi, RegistryError } from '../services'
 * Les pages ne voient que les interfaces RegistryService / ApiService.
 */

export * from './api.ts'
export * from './cardFetch.ts'
export * from './publish.ts'
export * from './registry.ts'
export * from './verification.ts'
export * from './wallet.ts'
export type { DemoFile } from './mockSeed.ts'

/** true si VITE_USE_MOCKS=true : contrat et backend simulés en mémoire. */
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

/** Latence simulée en mode mock, pour voir les états de chargement dans l'interface. */
const MOCK_LATENCY_MS = 600

let mockRegistry: MockRegistry | undefined
let mockApi: MockApi | undefined
let walletStore: WalletStore | undefined

/** Store du portefeuille MetaMask, partagé par toute l'application (voir useWallet). */
export function getWalletStore(): WalletStore {
  walletStore ??= createWalletStore()
  return walletStore
}

/**
 * En mode mock, le registre simulé utilise le compte et le réseau du vrai MetaMask
 * comme msg.sender et réseau courant. Sans effet hors mode mock.
 */
export function syncMockWallet(account: Address | null, chainId: number | null): void {
  if (!USE_MOCKS) return
  const registry = getMockRegistry()
  registry.setSender(account)
  registry.setChainId(chainId)
}

function notAvailable(what: string): Error {
  return new Error(
    `${what} : implémentation réelle pas encore disponible. Définissez VITE_USE_MOCKS=true dans .env.`,
  )
}

/** Registre mock partagé (le même pour getRegistry et la recherche de getApi). */
export function getMockRegistry(): MockRegistry {
  // Compte et réseau fournis par MetaMask via syncMockWallet.
  mockRegistry ??= createMockRegistry({
    sender: null,
    chainId: null,
    latencyMs: MOCK_LATENCY_MS,
    initial: MOCK_SEED.registry,
  })
  return mockRegistry
}

/** Fichiers fictifs à essayer sur /verify ; liste vide hors mode mock. */
export function getDemoFiles(): DemoFile[] {
  return USE_MOCKS ? createDemoFiles() : []
}

/** Publie une card et renvoie son URI. */
export type CardHost = (json: string) => Promise<string>

/**
 * En mode mock, simule l'hébergement d'une card (mock://) pour tester /publish sans
 * dépôt GitHub ni IPFS. null hors mode mock : l'utilisateur publie lui-même ses cards.
 */
export function getDemoCardHost(): CardHost | null {
  if (!USE_MOCKS) return null
  const api = getMockApi()
  return (json) => api.publishCard(json)
}

export function getRegistry(): RegistryService {
  if (USE_MOCKS) return getMockRegistry()
  // TODO : implémentation ethers dès que l'ABI (src/contracts/ModelRegistry.json) est disponible.
  throw notAvailable('Contrat ModelRegistry')
}

function getMockApi(): MockApi {
  mockApi ??= createMockApi({
    registry: getMockRegistry(),
    latencyMs: MOCK_LATENCY_MS,
    initialCards: MOCK_SEED.cards,
  })
  return mockApi
}

export function getApi(): ApiService {
  if (USE_MOCKS) return getMockApi()
  // TODO : client HTTP vers VITE_API_URL quand les endpoints du backend sont confirmés
  // (fetchCard = fetchCardOverHttp).
  throw notAvailable('Backend')
}
