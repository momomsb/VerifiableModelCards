import { useWallet, type Wallet } from '../hooks/useWallet.ts'
import { shortenAddress } from '../lib/format.ts'
import { explorerAddressUrl } from '../lib/network.ts'

const METAMASK_DOWNLOAD_URL = 'https://metamask.io/download/'

const buttonClass =
  'rounded-md px-3 py-1.5 text-sm font-medium text-white shadow-sm transition disabled:cursor-wait disabled:opacity-60'

/** Bouton de connexion MetaMask pour la barre de navigation. */
export function ConnectWallet() {
  const wallet = useWallet()

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <WalletControls wallet={wallet} />
      </div>
      {wallet.error && (
        <p role="alert" className="max-w-xs text-right text-xs text-red-600">
          {wallet.error}
        </p>
      )}
    </div>
  )
}

function WalletControls({ wallet }: { wallet: Wallet }) {
  switch (wallet.status) {
    case 'checking':
      return <span className="text-sm text-slate-500">Portefeuille…</span>

    case 'unavailable':
      return (
        <a
          href={METAMASK_DOWNLOAD_URL}
          target="_blank"
          rel="noreferrer"
          title="MetaMask est nécessaire pour publier. La vérification fonctionne sans."
          className={`${buttonClass} bg-orange-500 hover:bg-orange-600`}
        >
          Installer MetaMask
        </a>
      )

    case 'disconnected':
    case 'connecting':
      return (
        <button
          type="button"
          onClick={() => void wallet.connect()}
          disabled={wallet.status === 'connecting'}
          className={`${buttonClass} bg-indigo-600 hover:bg-indigo-700`}
        >
          {wallet.status === 'connecting' ? 'Connexion…' : 'Connecter MetaMask'}
        </button>
      )

    case 'connected':
      return (
        <>
          {wallet.isSepolia ? (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
              Sepolia
            </span>
          ) : (
            <>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                Mauvais réseau
              </span>
              <button
                type="button"
                onClick={() => void wallet.switchToSepolia()}
                disabled={wallet.switchingNetwork}
                className={`${buttonClass} bg-amber-600 hover:bg-amber-700`}
              >
                {wallet.switchingNetwork ? 'Changement…' : 'Passer sur Sepolia'}
              </button>
            </>
          )}
          {wallet.account && (
            <a
              href={explorerAddressUrl(wallet.account)}
              target="_blank"
              rel="noreferrer"
              title={wallet.account}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-sm text-slate-700 hover:bg-slate-50"
            >
              {shortenAddress(wallet.account)}
            </a>
          )}
        </>
      )
  }
}
