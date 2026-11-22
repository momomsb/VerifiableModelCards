import { useEffect, useSyncExternalStore } from 'react'
import { SEPOLIA_CHAIN_ID } from '../lib/network.ts'
import { getWalletStore, syncMockWallet, type WalletState, type WalletStore } from '../services/index.ts'

export interface Wallet extends WalletState {
  /** MetaMask (ou un autre portefeuille EIP-1193) est installé. */
  isInstalled: boolean
  /** Le portefeuille est sur Sepolia. */
  isSepolia: boolean
  connect: () => Promise<void>
  switchToSepolia: () => Promise<void>
}

/**
 * État du portefeuille MetaMask : compte, réseau, connexion et changement de réseau.
 * Se met à jour automatiquement sur accountsChanged et chainChanged.
 * L'état est partagé : tous les composants qui appellent useWallet voient le même.
 */
export function useWallet(store: WalletStore = getWalletStore()): Wallet {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)

  useEffect(() => {
    syncMockWallet(state.account, state.chainId)
  }, [state.account, state.chainId])

  return {
    ...state,
    isInstalled: state.status !== 'unavailable',
    isSepolia: state.chainId === SEPOLIA_CHAIN_ID,
    connect: store.connect,
    switchToSepolia: store.switchToSepolia,
  }
}
