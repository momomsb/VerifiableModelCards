import type { Wallet } from '../hooks/useWallet.ts'
import { text, useI18n, type Localized } from '../lib/i18n.ts'
import { Alert } from './Alert.tsx'
import { ConnectWallet } from './ConnectWallet.tsx'

/**
 * Bandeau affiché quand une écriture est impossible : MetaMask absent, non connecté ou
 * pas sur Sepolia. `action` complète la phrase, ex. « pour enregistrer ».
 */
export function WalletRequired({ wallet, action }: { wallet: Wallet; action: Localized }) {
  const { t } = useI18n()
  const message =
    wallet.status === 'unavailable'
      ? text(`MetaMask est nécessaire ${action.fr}.`, `MetaMask is required ${action.en}.`)
      : wallet.status === 'connected'
        ? text(
            `Votre portefeuille n’est pas sur Sepolia : changez de réseau ${action.fr}.`,
            `Your wallet is not on Sepolia: switch network ${action.en}.`,
          )
        : text(`Connectez MetaMask ${action.fr}.`, `Connect MetaMask ${action.en}.`)
  return (
    <Alert tone="warn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{t(message)}</p>
        <ConnectWallet />
      </div>
    </Alert>
  )
}
