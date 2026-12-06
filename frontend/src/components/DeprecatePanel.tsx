import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useWallet } from '../hooks/useWallet.ts'
import { shortenAddress } from '../lib/format.ts'
import { explorerTxUrl } from '../lib/network.ts'
import { errorMessage, isCreator, type ModelRecord, type RegistryService, type TxHash } from '../services/index.ts'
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
  | { status: 'failed'; message: string; txHash: TxHash | null }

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
  if (model.deprecated || wallet.status === 'unavailable' || wallet.status === 'checking') return null

  if (wallet.status !== 'connected') {
    return (
      <Box>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted">
            Vous êtes le créateur de ce modèle ? Connectez MetaMask pour pouvoir le déprécier.
          </p>
          <ConnectWallet />
        </div>
      </Box>
    )
  }

  if (!isCreator(wallet.account, model.creator)) {
    return (
      <Box>
        <p className="text-muted">
          Seul le créateur de ce modèle ({shortenAddress(model.creator)}) peut le déprécier. Le compte connecté (
          {shortenAddress(wallet.account!)}) n’est pas autorisé.
        </p>
      </Box>
    )
  }

  if (!wallet.isSepolia) {
    return <WalletRequired wallet={wallet} action="pour déprécier ce modèle" />
  }

  return <DeprecateForm registry={registry} model={model} onDeprecated={onDeprecated} />
}

function DeprecateForm({ registry, model, onDeprecated }: DeprecatePanelProps) {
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
      setState({ status: 'failed', message: errorMessage(error), txHash: submitted })
    } finally {
      sendingRef.current = false
    }
  }

  return (
    <Box>
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <h2 className={sectionTitle}>Déprécier ce modèle</h2>
        <p className="text-muted">
          Vous êtes le créateur de ce modèle. Le déprécier ne le supprime pas : il reste vérifiable, mais toute
          vérification affichera un avertissement avec le motif ci-dessous. <strong>Cette action est définitive.</strong>
        </p>
        <div>
          <label htmlFor={fieldId} className="mb-1 block font-semibold text-ink">
            Motif de la dépréciation *
          </label>
          <textarea
            id={fieldId}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
            placeholder="Ex. : biais détecté, remplacé par la version 2.0.0"
            className={inputClass}
          />
        </div>
        <Status state={state} />
        <button
          type="submit"
          disabled={busy || reason.trim() === ''}
          className={primaryButton}
        >
          {busy ? 'Dépréciation en cours…' : 'Déprécier ce modèle'}
        </button>
      </form>
    </Box>
  )
}

function Status({ state }: { state: DeprecateState }) {
  if (state.status === 'idle') return null
  const txHash = state.status === 'signing' ? null : state.txHash
  const txLink = txHash && (
    <p>
      <ExternalAnchor href={explorerTxUrl(txHash)}>Voir la transaction</ExternalAnchor>
    </p>
  )
  if (state.status === 'failed') {
    return (
      <Alert tone="bad" role="alert" title={state.message}>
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
