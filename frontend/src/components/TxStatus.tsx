import { explorerTxUrl } from '../lib/network.ts'
import type { TxState } from '../services/index.ts'
import { linkClass } from './styles.ts'

/** Suivi d'une transaction : signature demandée → en attente de confirmation → confirmée. */
export function TxStatus({ label, state }: { label: string; state: TxState }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <StatusIcon state={state} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium text-slate-900">{label}</p>
        <StatusText state={state} />
        {'txHash' in state && state.txHash && (
          <a href={explorerTxUrl(state.txHash)} target="_blank" rel="noreferrer" className={`text-sm ${linkClass}`}>
            Voir la transaction sur Etherscan
          </a>
        )}
      </div>
    </div>
  )
}

function StatusText({ state }: { state: TxState }) {
  switch (state.status) {
    case 'idle':
      return <p className="text-sm text-slate-500">En attente.</p>
    case 'signing':
      return <p className="text-sm text-indigo-700">Signature demandée : confirmez la transaction dans MetaMask…</p>
    case 'pending':
      return <p className="text-sm text-indigo-700">Transaction envoyée, en attente de confirmation…</p>
    case 'confirmed':
      return <p className="text-sm text-emerald-700">Confirmé : n° {state.id.toString()}</p>
    case 'failed':
      return (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )
  }
}

function StatusIcon({ state }: { state: TxState }) {
  const base = 'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold'
  switch (state.status) {
    case 'idle':
      return <span aria-hidden className={`${base} bg-slate-100 text-slate-400`}>·</span>
    case 'signing':
    case 'pending':
      return <span aria-hidden className={`${base} animate-pulse bg-indigo-100 text-indigo-700`}>…</span>
    case 'confirmed':
      return <span aria-hidden className={`${base} bg-emerald-100 text-emerald-700`}>✓</span>
    case 'failed':
      return <span aria-hidden className={`${base} bg-red-100 text-red-700`}>✗</span>
  }
}
