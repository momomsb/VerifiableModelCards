import { useWallet, type Wallet } from '../hooks/useWallet.ts'
import { shortenAddress } from '../lib/format.ts'
import { useI18n } from '../lib/i18n.ts'
import { explorerAddressUrl } from '../lib/network.ts'
import { Badge } from './Badge.tsx'
import { smallPrimaryButton, smallSecondaryButton } from './styles.ts'

const METAMASK_DOWNLOAD_URL = 'https://metamask.io/download/'

/** Connexion MetaMask, réseau et compte : barre de navigation et panneaux qui exigent une signature. */
export function ConnectWallet() {
  const wallet = useWallet()
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <WalletControls wallet={wallet} />
      </div>
      {wallet.error && (
        <p role="alert" className="max-w-xs text-sm font-semibold text-bad sm:text-right">
          {t(wallet.error)}
        </p>
      )}
    </div>
  )
}

function WalletControls({ wallet }: { wallet: Wallet }) {
  const { t } = useI18n()
  switch (wallet.status) {
    case 'checking':
      return <span className="text-sm text-muted">{t('Portefeuille…', 'Wallet…')}</span>

    case 'unavailable':
      return (
        <a
          href={METAMASK_DOWNLOAD_URL}
          target="_blank"
          rel="noreferrer"
          title={t(
            'MetaMask est nécessaire pour publier. La vérification fonctionne sans.',
            'MetaMask is required to publish. Verification works without it.',
          )}
          className={smallSecondaryButton}
        >
          {t('Installer MetaMask', 'Install MetaMask')}
        </a>
      )

    case 'disconnected':
    case 'connecting':
      return (
        <button
          type="button"
          onClick={() => void wallet.connect()}
          disabled={wallet.status === 'connecting'}
          className={smallPrimaryButton}
        >
          {wallet.status === 'connecting' ? t('Connexion…', 'Connecting…') : t('Connecter MetaMask', 'Connect MetaMask')}
        </button>
      )

    case 'connected':
      return (
        <>
          {wallet.isSepolia ? (
            <Badge tone="ok">Sepolia</Badge>
          ) : (
            <>
              <Badge tone="warn">{t('Mauvais réseau', 'Wrong network')}</Badge>
              <button
                type="button"
                onClick={() => void wallet.switchToSepolia()}
                disabled={wallet.switchingNetwork}
                className={smallPrimaryButton}
              >
                {wallet.switchingNetwork ? t('Changement…', 'Switching…') : t('Passer sur Sepolia', 'Switch to Sepolia')}
              </button>
            </>
          )}
          {wallet.account && (
            <a
              href={explorerAddressUrl(wallet.account)}
              target="_blank"
              rel="noreferrer"
              title={wallet.account}
              className={smallSecondaryButton}
            >
              {shortenAddress(wallet.account)}
            </a>
          )}
        </>
      )
  }
}
