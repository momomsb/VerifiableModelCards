import { CircleCheck } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { isRegistering, registrationRequest, type WizardState } from '../../hooks/usePublishWizard.ts'
import { useWallet } from '../../hooks/useWallet.ts'
import { text, useI18n } from '../../lib/i18n.ts'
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
  const { t } = useI18n()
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
        <h3 className={sectionTitle}>{t('Récapitulatif', 'Summary')}</h3>
        <DetailList>
          <Row label="Dataset">
            {dataset.kind === 'existing'
              ? t(
                  `n° ${dataset.record.id} · ${dataset.record.name} (déjà enregistré)`,
                  `#${dataset.record.id} · ${dataset.record.name} (already registered)`,
                )
              : t(`${dataset.draft.card.name} (nouveau)`, `${dataset.draft.card.name} (new)`)}
          </Row>
          {dataset.kind === 'new' && published.dataset && (
            <Row label="Dataset card">
              {published.dataset.uri}
            </Row>
          )}
          <Row label={t('Modèle', 'Model')}>
            {model.draft.card.name} {model.draft.card.version}
          </Row>
          <Row label="Model card">
            {published.model.uri}
          </Row>
        </DetailList>
        <p>
          {dataset.kind === 'new'
            ? t(
                'Deux transactions à signer dans MetaMask : le dataset, puis le modèle lié à son ID.',
                'Two transactions to sign in MetaMask: the dataset, then the model linked to its ID.',
              )
            : t(
                'Une transaction à signer dans MetaMask : le modèle, lié au dataset existant.',
                'One transaction to sign in MetaMask: the model, linked to the existing dataset.',
              )}
        </p>
      </section>

      {!walletReady && (
        <WalletRequired wallet={wallet} action={text('pour signer les transactions', 'to sign the transactions')} />
      )}

      <div className="space-y-3">
        {dataset.kind === 'new' && (
          <TxStatus label={t('1. Enregistrement du dataset', '1. Dataset registration')} state={tx.dataset} />
        )}
        <TxStatus
          label={`${dataset.kind === 'new' ? '2. ' : ''}${t('Enregistrement du modèle', 'Model registration')}`}
          state={tx.model}
        />
      </div>

      <button
        type="button"
        onClick={() => void register()}
        disabled={!walletReady || running || !request}
        className={primaryButton}
      >
        {running
          ? t('Enregistrement en cours…', 'Registering…')
          : failed
            ? t('Réessayer', 'Try again')
            : t('Enregistrer sur Sepolia', 'Register on Sepolia')}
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
  const { t } = useI18n()
  const txLabel = t('transaction sur Etherscan', 'transaction on Etherscan')
  return (
    <section className={`overflow-hidden ${panelClass}`}>
      <div className="flex items-center gap-4 bg-ok p-6 text-white">
        <CircleCheck className="size-10 shrink-0" />
        <h3 className="font-display text-2xl font-bold sm:text-3xl">
          {t('Modèle enregistré sur Sepolia', 'Model registered on Sepolia')}
        </h3>
      </div>
      <div className="space-y-6 p-6">
        <DetailList>
          <Row label="Dataset">
            <Link to={`/datasets/${datasetId}`} className={linkClass}>
              {t(`Dataset n° ${datasetId}`, `Dataset #${datasetId}`)}
            </Link>
            {datasetTx ? (
              <>
                {' · '}
                <ExternalAnchor href={explorerTxUrl(datasetTx)}>{txLabel}</ExternalAnchor>
              </>
            ) : (
              t(' (déjà enregistré)', ' (already registered)')
            )}
          </Row>
          <Row label={t('Modèle', 'Model')}>
            <Link to={`/models/${modelId}`} className={linkClass}>
              {t(`Modèle n° ${modelId}`, `Model #${modelId}`)}
            </Link>
            {' · '}
            <ExternalAnchor href={explorerTxUrl(modelTx)}>{txLabel}</ExternalAnchor>
          </Row>
        </DetailList>
        <div className="flex flex-wrap gap-3">
          <Link to="/verify" className={primaryButton}>
            {t('Vérifier ce modèle', 'Verify this model')}
          </Link>
          <button type="button" onClick={onReset} className={secondaryButton}>
            {t('Publier un autre modèle', 'Publish another model')}
          </button>
        </div>
      </div>
    </section>
  )
}
