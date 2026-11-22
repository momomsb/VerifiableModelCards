import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { isRegistering, registrationRequest, type WizardState } from '../../hooks/usePublishWizard.ts'
import { useWallet, type Wallet } from '../../hooks/useWallet.ts'
import { explorerTxUrl } from '../../lib/network.ts'
import { registerPublication, type RegistryService, type TxKind, type TxState } from '../../services/index.ts'
import { ConnectWallet } from '../ConnectWallet.tsx'
import { linkClass, primaryButton, secondaryButton } from '../styles.ts'
import { TxStatus } from '../TxStatus.tsx'
import { DetailRow } from './StepSummary.tsx'

interface RegistrationStepProps {
  registry: RegistryService
  state: WizardState
  onTxUpdate: (tx: TxKind, state: TxState) => void
  onReset: () => void
}

/** Étape 4 : registerDataset (si nouveau) puis registerModel, signés dans MetaMask. */
export function RegistrationStep({ registry, state, onTxUpdate, onReset }: RegistrationStepProps) {
  const wallet = useWallet()
  const sendingRef = useRef(false)
  const request = registrationRequest(state)
  const { dataset, model, published, tx } = state
  if (!dataset || !model || !published.model) return null

  const running = isRegistering(state)
  const failed = tx.dataset.status === 'failed' || tx.model.status === 'failed'
  const walletReady = wallet.status === 'connected' && wallet.isSepolia
  const datasetId = dataset.kind === 'existing' ? dataset.record.id : tx.dataset.status === 'confirmed' ? tx.dataset.id : null

  async function register() {
    if (!request || sendingRef.current) return
    sendingRef.current = true
    try {
      await registerPublication(registry, request, onTxUpdate)
    } finally {
      sendingRef.current = false
    }
  }

  if (tx.model.status === 'confirmed' && datasetId !== null) {
    return (
      <Success
        datasetId={datasetId}
        datasetTx={tx.dataset.status === 'confirmed' ? tx.dataset.txHash : null}
        modelId={tx.model.id}
        modelTx={tx.model.txHash}
        onReset={onReset}
      />
    )
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Récapitulatif</h2>
        <dl className="space-y-2">
          <DetailRow label="Dataset">
            {dataset.kind === 'existing'
              ? `n° ${dataset.record.id} · ${dataset.record.name} (déjà enregistré)`
              : `${dataset.draft.card.name} (nouveau)`}
          </DetailRow>
          {dataset.kind === 'new' && published.dataset && (
            <DetailRow label="Dataset card">
              <span className="break-all font-mono text-xs">{published.dataset.uri}</span>
            </DetailRow>
          )}
          <DetailRow label="Modèle">
            {model.draft.card.name} {model.draft.card.version}
          </DetailRow>
          <DetailRow label="Model card">
            <span className="break-all font-mono text-xs">{published.model.uri}</span>
          </DetailRow>
        </dl>
        <p className="mt-3 text-sm text-slate-600">
          {dataset.kind === 'new'
            ? 'Deux transactions à signer dans MetaMask : le dataset, puis le modèle lié à son ID.'
            : 'Une transaction à signer dans MetaMask : le modèle, lié au dataset existant.'}
        </p>
      </section>

      {!walletReady && <WalletRequired wallet={wallet} />}

      <div className="space-y-3">
        {dataset.kind === 'new' && <TxStatus label="1. Enregistrement du dataset" state={tx.dataset} />}
        <TxStatus label={dataset.kind === 'new' ? '2. Enregistrement du modèle' : 'Enregistrement du modèle'} state={tx.model} />
      </div>

      <button
        type="button"
        onClick={() => void register()}
        disabled={!walletReady || running || !request}
        className={primaryButton}
      >
        {running ? 'Enregistrement en cours…' : failed ? 'Réessayer' : 'Enregistrer sur Sepolia'}
      </button>
    </div>
  )
}

function WalletRequired({ wallet }: { wallet: Wallet }) {
  const message =
    wallet.status === 'unavailable'
      ? 'MetaMask est nécessaire pour signer les transactions.'
      : wallet.status === 'connected'
        ? 'Votre portefeuille n’est pas sur Sepolia : changez de réseau pour enregistrer.'
        : 'Connectez MetaMask pour signer les transactions.'
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm text-amber-900">{message}</p>
      <ConnectWallet />
    </div>
  )
}

function Success({
  datasetId,
  datasetTx,
  modelId,
  modelTx,
  onReset,
}: {
  datasetId: bigint
  datasetTx: string | null
  modelId: bigint
  modelTx: string
  onReset: () => void
}) {
  return (
    <section className="space-y-4 rounded-lg border border-emerald-300 bg-emerald-50 p-6">
      <h2 className="text-xl font-semibold text-emerald-900">✓ Modèle enregistré sur Sepolia</h2>
      <dl className="space-y-3">
        <DetailRow label="Dataset">
          <Link to={`/datasets/${datasetId}`} className={linkClass}>
            Dataset n° {datasetId.toString()}
          </Link>
          {datasetTx ? (
            <>
              {' · '}
              <a href={explorerTxUrl(datasetTx)} target="_blank" rel="noreferrer" className={linkClass}>
                transaction sur Etherscan
              </a>
            </>
          ) : (
            ' (déjà enregistré)'
          )}
        </DetailRow>
        <DetailRow label="Modèle">
          <Link to={`/models/${modelId}`} className={linkClass}>
            Modèle n° {modelId.toString()}
          </Link>
          {' · '}
          <a href={explorerTxUrl(modelTx)} target="_blank" rel="noreferrer" className={linkClass}>
            transaction sur Etherscan
          </a>
        </DetailRow>
      </dl>
      <div className="flex flex-wrap gap-3">
        <Link to="/verify" className={primaryButton}>
          Vérifier ce modèle
        </Link>
        <button type="button" onClick={onReset} className={secondaryButton}>
          Publier un autre modèle
        </button>
      </div>
    </section>
  )
}
