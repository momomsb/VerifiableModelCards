import type { Wallet } from '../hooks/useWallet.ts'
import { Alert } from './Alert.tsx'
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
    <Alert tone="warn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{message}</p>
        <ConnectWallet />
      </div>
    </Alert>
  )
}
