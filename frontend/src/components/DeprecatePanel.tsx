import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useWallet } from '../hooks/useWallet.ts'
import { shortenAddress } from '../lib/format.ts'
import { explorerTxUrl } from '../lib/network.ts'
import { errorMessage, isCreator, type ModelRecord, type RegistryService, type TxHash } from '../services/index.ts'
import { ConnectWallet } from './ConnectWallet.tsx'
import { linkClass } from './styles.ts'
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
          <p className="text-sm text-slate-600">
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
        <p className="text-sm text-slate-600">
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
      <form onSubmit={(e) => void submit(e)} className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Déprécier ce modèle</h2>
        <p className="text-sm text-slate-600">
          Vous êtes le créateur de ce modèle. Le déprécier ne le supprime pas : il reste vérifiable, mais toute
          vérification affichera un avertissement avec le motif ci-dessous. <strong>Cette action est définitive.</strong>
        </p>
        <div>
          <label htmlFor={fieldId} className="mb-1 block text-sm font-medium text-slate-700">
            Motif de la dépréciation *
          </label>
          <textarea
            id={fieldId}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
            placeholder="Ex. : biais détecté, remplacé par la version 2.0.0"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
        <Status state={state} />
        <button
          type="submit"
          disabled={busy || reason.trim() === ''}
          className="rounded-md bg-amber-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Dépréciation en cours…' : 'Déprécier ce modèle'}
        </button>
      </form>
    </Box>
  )
}

function Status({ state }: { state: DeprecateState }) {
  const txLink = (txHash: TxHash | null) =>
    txHash && (
      <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer" className={`ml-1 ${linkClass}`}>
        Voir la transaction
      </a>
    )
  switch (state.status) {
    case 'idle':
      return null
    case 'signing':
      return <p role="status" className="text-sm text-indigo-700">Signature demandée : confirmez dans MetaMask…</p>
    case 'pending':
      return (
        <p role="status" className="text-sm text-indigo-700">
          Transaction envoyée, en attente de confirmation…{txLink(state.txHash)}
        </p>
      )
    case 'failed':
      return (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
          {txLink(state.txHash)}
        </p>
      )
  }
}

function Box({ children }: { children: ReactNode }) {
  return <section className="rounded-lg border border-slate-200 bg-white p-5">{children}</section>
}
