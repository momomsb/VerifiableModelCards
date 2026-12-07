import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useWallet } from '../hooks/useWallet.ts'
import { shortenAddress } from '../lib/format.ts'
import { errorText, text, useI18n, type Localized } from '../lib/i18n.ts'
import { explorerTxUrl } from '../lib/network.ts'
import { isCreator, type ModelRecord, type RegistryService, type TxHash } from '../services/index.ts'
import { Alert } from './Alert.tsx'
import { ConnectWallet } from './ConnectWallet.tsx'
import { ExternalAnchor } from './RecordDetails.tsx'
import { inputClass, panelClass, primaryButton, sectionTitle } from './styles.ts'
import { TxProgress } from './TxStatus.tsx'
import { WalletRequired } from './WalletRequired.tsx'

type DeprecateState =
  | { status: 'idle' }
  /** MetaMask attend la signature. */
  | { status: 'signing' }
  /** Envoyée, en attente du minage. */
  | { status: 'pending'; txHash: TxHash }
  | { status: 'failed'; message: Localized; txHash: TxHash | null }

interface DeprecatePanelProps {
  registry: RegistryService
  model: ModelRecord
  /** Appelé une fois la transaction confirmée (la page recharge alors la fiche). */
  onDeprecated: () => void
}

/**
 * Dépréciation d'un modèle par son créateur (fonction `deprecate` du contrat).
 * Le formulaire n'est proposé qu'au compte créateur, connecté sur Sepolia ; le contrat le
 * vérifie de toute façon (revert « not creator »). Rien n'est affiché sans MetaMask :
 * la consultation de la fiche ne doit jamais dépendre d'un portefeuille.
 */
export function DeprecatePanel({ registry, model, onDeprecated }: DeprecatePanelProps) {
  const wallet = useWallet()
  const { t } = useI18n()
  if (model.deprecated || wallet.status === 'unavailable' || wallet.status === 'checking') return null

  if (wallet.status !== 'connected') {
    return (
      <Box>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted">
            {t(
              'Vous êtes le créateur de ce modèle ? Connectez MetaMask pour pouvoir le déprécier.',
              'Are you the creator of this model? Connect MetaMask to be able to deprecate it.',
            )}
          </p>
          <ConnectWallet />
        </div>
      </Box>
    )
  }

  if (!isCreator(wallet.account, model.creator)) {
    const creator = shortenAddress(model.creator)
    const account = shortenAddress(wallet.account!)
    return (
      <Box>
        <p className="text-muted">
          {t(
            `Seul le créateur de ce modèle (${creator}) peut le déprécier. Le compte connecté (${account}) n’est pas autorisé.`,
            `Only the creator of this model (${creator}) can deprecate it. The connected account (${account}) is not allowed to.`,
          )}
        </p>
      </Box>
    )
  }

  if (!wallet.isSepolia) {
    return <WalletRequired wallet={wallet} action={text('pour déprécier ce modèle', 'to deprecate this model')} />
  }

  return <DeprecateForm registry={registry} model={model} onDeprecated={onDeprecated} />
}

function DeprecateForm({ registry, model, onDeprecated }: DeprecatePanelProps) {
  const { t } = useI18n()
  const [reason, setReason] = useState('')
  const [state, setState] = useState<DeprecateState>({ status: 'idle' })
  const sendingRef = useRef(false)
  const fieldId = useId()
  const busy = state.status === 'signing' || state.status === 'pending'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sendingRef.current || reason.trim() === '') return
    sendingRef.current = true
    let submitted: TxHash | null = null
    setState({ status: 'signing' })
    try {
      await registry.deprecate(model.id, reason.trim(), {
        onSubmitted: (txHash) => {
          submitted = txHash
          setState({ status: 'pending', txHash })
        },
      })
      onDeprecated()
    } catch (error) {
      setState({ status: 'failed', message: errorText(error), txHash: submitted })
    } finally {
      sendingRef.current = false
    }
  }

  return (
    <Box>
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <h2 className={sectionTitle}>{t('Déprécier ce modèle', 'Deprecate this model')}</h2>
        <p className="text-muted">
          {t(
            'Vous êtes le créateur de ce modèle. Le déprécier ne le supprime pas : il reste vérifiable, mais toute vérification affichera un avertissement avec le motif ci-dessous.',
            'You are the creator of this model. Deprecating it does not delete it: it can still be verified, but every verification will show a warning with the reason below.',
          )}{' '}
          <strong>{t('Cette action est définitive.', 'This action is permanent.')}</strong>
        </p>
        <div>
          <label htmlFor={fieldId} className="mb-1 block font-semibold text-ink">
            {t('Motif de la dépréciation', 'Reason for deprecation')} *
          </label>
          <textarea
            id={fieldId}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
            placeholder={t('Ex. : biais détecté, remplacé par la version 2.0.0', 'E.g. bias found, replaced by version 2.0.0')}
            className={inputClass}
          />
        </div>
        <Status state={state} />
        <button
          type="submit"
          disabled={busy || reason.trim() === ''}
          className={primaryButton}
        >
          {busy ? t('Dépréciation en cours…', 'Deprecating…') : t('Déprécier ce modèle', 'Deprecate this model')}
        </button>
      </form>
    </Box>
  )
}

function Status({ state }: { state: DeprecateState }) {
  const { t } = useI18n()
  if (state.status === 'idle') return null
  const txHash = state.status === 'signing' ? null : state.txHash
  const txLink = txHash && (
    <p>
      <ExternalAnchor href={explorerTxUrl(txHash)}>{t('Voir la transaction', 'View the transaction')}</ExternalAnchor>
    </p>
  )
  if (state.status === 'failed') {
    return (
      <Alert tone="bad" role="alert" title={t(state.message)}>
        {txLink}
      </Alert>
    )
  }
  return (
    <>
      <TxProgress status={state.status} />
      {txLink}
    </>
  )
}

function Box({ children }: { children: ReactNode }) {
  return <section className={`p-6 ${panelClass}`}>{children}</section>
}
