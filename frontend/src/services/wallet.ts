import { errorText, text, type Localized } from '../lib/i18n.ts'
import { SEPOLIA_ADD_CHAIN_PARAMS, SEPOLIA_CHAIN_ID_HEX } from '../lib/network.ts'
import type { Address } from './registry.ts'

/*
 * Connexion au portefeuille injecté (MetaMask) via l'API standard EIP-1193.
 * L'état est conservé dans un « store » partagé : tous les composants qui utilisent
 * useWallet voient le même compte et le même réseau.
 */

/** Fournisseur injecté par MetaMask dans window.ethereum (EIP-1193). */
export interface Eip1193Provider {
  isMetaMask?: boolean
  /** Présent quand plusieurs extensions injectent un fournisseur. */
  providers?: Eip1193Provider[]
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on(event: string, listener: (value: unknown) => void): void
  removeListener(event: string, listener: (value: unknown) => void): void
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider
  }
}

/** Codes d'erreur EIP-1193 / MetaMask utiles. */
export const WALLET_ERROR_CODES = {
  /** L'utilisateur a refusé la demande. */
  USER_REJECTED: 4001,
  /** Le réseau demandé n'est pas configuré dans le portefeuille. */
  UNRECOGNIZED_CHAIN: 4902,
  /** Une demande identique attend déjà une réponse dans MetaMask. */
  REQUEST_PENDING: -32002,
} as const

export type WalletStatus =
  /** Lecture initiale du compte en cours. */
  | 'checking'
  /** Aucun portefeuille injecté : MetaMask n'est pas installé. */
  | 'unavailable'
  | 'disconnected'
  | 'connecting'
  | 'connected'

export interface WalletState {
  status: WalletStatus
  /** Compte actif (null si non connecté). */
  account: Address | null
  /** Réseau du portefeuille (null si inconnu). */
  chainId: number | null
  /** Une demande wallet_switchEthereumChain est en cours. */
  switchingNetwork: boolean
  /** Dernière erreur, prête à afficher. */
  error: Localized | null
}

export interface WalletStore {
  subscribe(listener: () => void): () => void
  getSnapshot(): WalletState
  /** Ouvre MetaMask pour autoriser la dApp (eth_requestAccounts). */
  connect(): Promise<void>
  /** Demande à MetaMask de passer sur Sepolia, en l'ajoutant si nécessaire. */
  switchToSepolia(): Promise<void>
}

/** Fournisseur injecté, en privilégiant MetaMask si plusieurs extensions sont présentes. */
export function getInjectedProvider(): Eip1193Provider | null {
  const injected = typeof window === 'undefined' ? undefined : window.ethereum
  if (!injected) return null
  return injected.providers?.find((p) => p.isMetaMask) ?? injected
}

function errorCode(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const e = error as { code?: unknown; data?: { originalError?: { code?: unknown } } }
  // MetaMask mobile encapsule le vrai code dans data.originalError.
  const nested = e.data?.originalError?.code
  if (typeof nested === 'number') return nested
  return typeof e.code === 'number' ? e.code : undefined
}

/** Message utilisateur pour une erreur renvoyée par le portefeuille. */
export function describeWalletError(error: unknown): Localized {
  switch (errorCode(error)) {
    case WALLET_ERROR_CODES.USER_REJECTED:
      return text('Demande refusée dans MetaMask.', 'Request rejected in MetaMask.')
    case WALLET_ERROR_CODES.REQUEST_PENDING:
      return text(
        'Une demande attend déjà votre réponse : ouvrez MetaMask.',
        'A request is already waiting for your answer: open MetaMask.',
      )
    case WALLET_ERROR_CODES.UNRECOGNIZED_CHAIN:
      return text("Le réseau Sepolia n'est pas configuré dans MetaMask.", 'The Sepolia network is not set up in MetaMask.')
  }
  const message = errorText(error)
  return text(`Erreur MetaMask : ${message.fr}`, `MetaMask error: ${message.en}`)
}

/** "0xaa36a7" -> 11155111 ; null si la valeur est invalide. */
export function parseChainId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) return value
  if (typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value)) return Number.parseInt(value, 16)
  return null
}

/** Premier compte d'une réponse eth_accounts / accountsChanged, null si aucun. */
export function firstAccount(value: unknown): Address | null {
  if (!Array.isArray(value)) return null
  const [account] = value as unknown[]
  return typeof account === 'string' && /^0x[0-9a-fA-F]{40}$/.test(account) ? (account as Address) : null
}

const CHECKING: WalletState = {
  status: 'checking',
  account: null,
  chainId: null,
  switchingNetwork: false,
  error: null,
}

const UNAVAILABLE: WalletState = { ...CHECKING, status: 'unavailable' }

/**
 * Crée un store de portefeuille. Il s'abonne aux événements de MetaMask au premier
 * abonné et se désabonne (puis se réinitialise) quand il n'en reste plus.
 */
export function createWalletStore(
  getProvider: () => Eip1193Provider | null = getInjectedProvider,
): WalletStore {
  let state = CHECKING
  let provider: Eip1193Provider | null = null
  /** Incrémenté à chaque arrêt : les réponses arrivées après coup sont ignorées. */
  let session = 0
  const listeners = new Set<() => void>()

  function set(patch: Partial<WalletState>): void {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  function onAccountsChanged(accounts: unknown): void {
    const account = firstAccount(accounts)
    set(account ? { status: 'connected', account, error: null } : { status: 'disconnected', account: null })
  }

  function onChainChanged(chainId: unknown): void {
    set({ chainId: parseChainId(chainId), error: null })
  }

  function start(): void {
    provider = getProvider()
    if (!provider) {
      // Même objet que getSnapshot() avant abonnement : pas de rendu inutile.
      state = UNAVAILABLE
      return
    }
    provider.on('accountsChanged', onAccountsChanged)
    provider.on('chainChanged', onChainChanged)

    const current = session
    // eth_accounts n'ouvre pas MetaMask : il renvoie le compte si la dApp est déjà autorisée.
    Promise.all([provider.request({ method: 'eth_accounts' }), provider.request({ method: 'eth_chainId' })])
      .then(([accounts, chainId]) => {
        if (current !== session) return
        onChainChanged(chainId)
        onAccountsChanged(accounts)
      })
      .catch((error: unknown) => {
        if (current !== session) return
        set({ status: 'disconnected', error: describeWalletError(error) })
      })
  }

  function stop(): void {
    provider?.removeListener('accountsChanged', onAccountsChanged)
    provider?.removeListener('chainChanged', onChainChanged)
    provider = null
    session++
    state = CHECKING
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) start()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) stop()
      }
    },

    getSnapshot() {
      // Avant le premier abonnement, éviter d'afficher « vérification » si MetaMask est absent.
      if (listeners.size === 0) return getProvider() ? CHECKING : UNAVAILABLE
      return state
    },

    async connect() {
      const p = provider
      if (!p) return
      const current = session
      set({ status: 'connecting', error: null })
      try {
        const accounts = await p.request({ method: 'eth_requestAccounts' })
        const chainId = await p.request({ method: 'eth_chainId' })
        if (current !== session) return
        onChainChanged(chainId)
        onAccountsChanged(accounts)
      } catch (error) {
        if (current !== session) return
        set({ status: state.account ? 'connected' : 'disconnected', error: describeWalletError(error) })
      }
    },

    async switchToSepolia() {
      const p = provider
      if (!p) return
      const current = session
      set({ switchingNetwork: true, error: null })
      try {
        try {
          await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }] })
        } catch (error) {
          if (errorCode(error) !== WALLET_ERROR_CODES.UNRECOGNIZED_CHAIN) throw error
          await p.request({ method: 'wallet_addEthereumChain', params: [SEPOLIA_ADD_CHAIN_PARAMS] })
        }
        // chainChanged met aussi l'état à jour ; on relit pour ne pas dépendre de l'ordre des événements.
        const chainId = await p.request({ method: 'eth_chainId' })
        if (current !== session) return
        onChainChanged(chainId)
      } catch (error) {
        if (current !== session) return
        set({ error: describeWalletError(error) })
      } finally {
        if (current === session) set({ switchingNetwork: false })
      }
    },
  }
}
