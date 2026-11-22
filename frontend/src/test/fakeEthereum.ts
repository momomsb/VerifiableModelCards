import { vi } from 'vitest'
import type { Eip1193Provider } from '../services/wallet.ts'

/*
 * Faux MetaMask (EIP-1193) pour les tests : comptes autorisés, réseau courant,
 * événements accountsChanged / chainChanged et erreurs à la demande.
 */

export const ACCOUNT_A = '0x1234567890abcdef1234567890abcdef12345678'
export const ACCOUNT_B = '0xabcdefabcdefabcdefabcdefabcdefabcdef0001'
export const MAINNET_HEX = '0x1'
export const SEPOLIA_HEX = '0xaa36a7'

export function providerError(code: number, message = `erreur ${code}`): Error & { code: number } {
  return Object.assign(new Error(message), { code })
}

export interface FakeEthereumOptions {
  /** Comptes déjà autorisés (renvoyés par eth_accounts). */
  authorized?: string[]
  chainId?: string
  /** Réseaux connus du portefeuille ; les autres donnent l'erreur 4902. */
  knownChains?: string[]
}

type Listener = (value: unknown) => void
type RequestArgs = { method: string; params?: unknown[] }

export function createFakeEthereum(options: FakeEthereumOptions = {}) {
  const listeners = new Map<string, Set<Listener>>()
  const failures = new Map<string, unknown>()
  const state = {
    authorized: [...(options.authorized ?? [])],
    chainId: options.chainId ?? SEPOLIA_HEX,
    knownChains: new Set(options.knownChains ?? [MAINNET_HEX, SEPOLIA_HEX]),
  }

  function emit(event: string, value: unknown): void {
    for (const listener of listeners.get(event) ?? []) listener(value)
  }

  function setChain(chainId: string): void {
    state.chainId = chainId
    emit('chainChanged', chainId)
  }

  const request = vi.fn(async ({ method, params = [] }: RequestArgs): Promise<unknown> => {
    // Comme MetaMask, ne jamais répondre ni émettre d'événement de façon synchrone.
    await Promise.resolve()
    if (failures.has(method)) {
      const error = failures.get(method)
      failures.delete(method)
      throw error
    }
    const chainParam = (params[0] as { chainId?: string } | undefined)?.chainId ?? ''
    switch (method) {
      case 'eth_accounts':
        return [...state.authorized]
      case 'eth_chainId':
        return state.chainId
      case 'eth_requestAccounts':
        if (state.authorized.length === 0) {
          state.authorized = [ACCOUNT_A]
          emit('accountsChanged', [...state.authorized])
        }
        return [...state.authorized]
      case 'wallet_switchEthereumChain':
        if (!state.knownChains.has(chainParam)) throw providerError(4902, 'Unrecognized chain ID')
        setChain(chainParam)
        return null
      case 'wallet_addEthereumChain':
        // MetaMask propose ensuite de basculer sur le réseau ajouté.
        state.knownChains.add(chainParam)
        setChain(chainParam)
        return null
      default:
        throw providerError(4200, `Méthode non supportée : ${method}`)
    }
  })

  const provider = {
    isMetaMask: true,
    request,
    on(event: string, listener: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event)!.add(listener)
    },
    removeListener(event: string, listener: Listener) {
      listeners.get(event)?.delete(listener)
    },
    /** Simule un événement émis par MetaMask. */
    emit,
    listenerCount(event: string): number {
      return listeners.get(event)?.size ?? 0
    },
    /** Le prochain appel à `method` échouera avec `error`. */
    failNext(method: string, error: unknown): void {
      failures.set(method, error)
    },
    state,
  } satisfies Eip1193Provider & Record<string, unknown>

  return provider
}

export type FakeEthereum = ReturnType<typeof createFakeEthereum>
