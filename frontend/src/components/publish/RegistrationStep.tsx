import { CircleCheck } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { isRegistering, registrationRequest, type WizardState } from '../../hooks/usePublishWizard.ts'
import { useWallet } from '../../hooks/useWallet.ts'
import { explorerTxUrl } from '../../lib/network.ts'
import { registerPublication, type RegistryService, type TxKind, type TxState } from '../../services/index.ts'
import { DetailList, ExternalAnchor, Row } from '../RecordDetails.tsx'
import { linkClass, panelClass, primaryButton, secondaryButton, sectionTitle } from '../styles.ts'
import { TxStatus } from '../TxStatus.tsx'
import { WalletRequired } from '../WalletRequired.tsx'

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
      <section className={`space-y-4 p-6 ${panelClass}`}>
        <h3 className={sectionTitle}>Récapitulatif</h3>
        <DetailList>
          <Row label="Dataset">
            {dataset.kind === 'existing'
              ? `n° ${dataset.record.id} · ${dataset.record.name} (déjà enregistré)`
              : `${dataset.draft.card.name} (nouveau)`}
          </Row>
          {dataset.kind === 'new' && published.dataset && (
            <Row label="Dataset card">
              {published.dataset.uri}
            </Row>
          )}
          <Row label="Modèle">
            {model.draft.card.name} {model.draft.card.version}
          </Row>
          <Row label="Model card">
            {published.model.uri}
          </Row>
        </DetailList>
        <p>
          {dataset.kind === 'new'
            ? 'Deux transactions à signer dans MetaMask : le dataset, puis le modèle lié à son ID.'
            : 'Une transaction à signer dans MetaMask : le modèle, lié au dataset existant.'}
        </p>
      </section>

      {!walletReady && <WalletRequired wallet={wallet} action="pour signer les transactions" />}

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
    <section className={`overflow-hidden ${panelClass}`}>
      <div className="flex items-center gap-4 bg-ok p-6 text-white">
        <CircleCheck className="size-10 shrink-0" />
        <h3 className="font-display text-2xl font-bold sm:text-3xl">Modèle enregistré sur Sepolia</h3>
      </div>
      <div className="space-y-6 p-6">
        <DetailList>
          <Row label="Dataset">
            <Link to={`/datasets/${datasetId}`} className={linkClass}>
              Dataset n° {datasetId.toString()}
            </Link>
            {datasetTx ? (
              <>
                {' · '}
                <ExternalAnchor href={explorerTxUrl(datasetTx)}>transaction sur Etherscan</ExternalAnchor>
              </>
            ) : (
              ' (déjà enregistré)'
            )}
          </Row>
          <Row label="Modèle">
            <Link to={`/models/${modelId}`} className={linkClass}>
              Modèle n° {modelId.toString()}
            </Link>
            {' · '}
            <ExternalAnchor href={explorerTxUrl(modelTx)}>transaction sur Etherscan</ExternalAnchor>
          </Row>
        </DetailList>
        <div className="flex flex-wrap gap-3">
          <Link to="/verify" className={primaryButton}>
            Vérifier ce modèle
          </Link>
          <button type="button" onClick={onReset} className={secondaryButton}>
            Publier un autre modèle
          </button>
        </div>
      </div>
    </section>
  )
}
