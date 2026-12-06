import type { Wallet } from '../hooks/useWallet.ts'
import { ConnectWallet } from './ConnectWallet.tsx'

/**
 * Bandeau affiché quand une écriture est impossible : MetaMask absent, non connecté ou
 * pas sur Sepolia. `action` complète la phrase, ex. « pour enregistrer ».
 */
export function WalletRequired({ wallet, action }: { wallet: Wallet; action: string }) {
  const message =
    wallet.status === 'unavailable'
      ? `MetaMask est nécessaire ${action}.`
      : wallet.status === 'connected'
        ? `Votre portefeuille n’est pas sur Sepolia : changez de réseau ${action}.`
        : `Connectez MetaMask ${action}.`
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm text-amber-900">{message}</p>
      <ConnectWallet />
    </div>
  )
}
