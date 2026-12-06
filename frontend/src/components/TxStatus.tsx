import { Circle, CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import { explorerTxUrl } from '../lib/network.ts'
import type { TxState } from '../services/index.ts'
import { ExternalAnchor } from './RecordDetails.tsx'
import { panelClass } from './styles.ts'

/** Suivi d'une transaction : signature demandée → en attente de confirmation → confirmée. */
export function TxStatus({ label, state }: { label: string; state: TxState }) {
  return (
    <div className={`space-y-3 p-5 ${panelClass}`}>
      <p className="text-lg font-semibold text-ink">{label}</p>
      <StatusText state={state} />
      {'txHash' in state && state.txHash && (
        <p>
          <ExternalAnchor href={explorerTxUrl(state.txHash)}>Voir la transaction sur Etherscan</ExternalAnchor>
        </p>
      )}
    </div>
  )
}

function StatusText({ state }: { state: TxState }) {
  switch (state.status) {
    case 'idle':
      return <p className="text-muted">En attente.</p>
    case 'signing':
    case 'pending':
      return <TxProgress status={state.status} />
    case 'confirmed':
      return (
        <p className="flex gap-2 font-semibold text-ok">
          <CircleCheck className="mt-0.5 size-5 shrink-0" />
          <span>Confirmé : n° {state.id.toString()}</span>
        </p>
      )
    case 'failed':
      return (
        <p role="alert" className="flex gap-2 font-semibold text-bad">
          <CircleX className="mt-0.5 size-5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{state.message}</span>
        </p>
      )
  }
}

/** Ce qu'on attend : d'abord l'utilisateur (signature), puis le réseau (confirmation). */
export function TxProgress({ status }: { status: 'signing' | 'pending' }) {
  const signed = status === 'pending'
  const active = 'font-semibold text-ink'
  return (
    <ol role="status" className="space-y-2">
      <li className={`flex gap-2 ${signed ? 'text-muted' : active}`}>
        {signed ? <CircleCheck className={iconClass} /> : <LoaderCircle className={`${iconClass} animate-spin`} />}
        {signed ? 'Transaction signée et envoyée' : 'À vous : confirmez la transaction dans MetaMask'}
      </li>
      <li className={`flex gap-2 ${signed ? active : 'text-muted'}`}>
        {signed ? <LoaderCircle className={`${iconClass} animate-spin`} /> : <Circle className={iconClass} />}
        {signed ? 'Le réseau Sepolia confirme la transaction : rien à faire' : 'Confirmation par le réseau Sepolia'}
      </li>
    </ol>
  )
}

const iconClass = 'mt-0.5 size-5 shrink-0 text-brand'
