import { Circle, CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import { useI18n } from '../lib/i18n.ts'
import { explorerTxUrl } from '../lib/network.ts'
import type { TxState } from '../services/index.ts'
import { ExternalAnchor } from './RecordDetails.tsx'
import { panelClass } from './styles.ts'

/** Suivi d'une transaction : signature demandée → en attente de confirmation → confirmée. */
export function TxStatus({ label, state }: { label: string; state: TxState }) {
  const { t } = useI18n()
  return (
    <div className={`space-y-3 p-5 ${panelClass}`}>
      <p className="text-lg font-semibold text-ink">{label}</p>
      <StatusText state={state} />
      {'txHash' in state && state.txHash && (
        <p>
          <ExternalAnchor href={explorerTxUrl(state.txHash)}>
            {t('Voir la transaction sur Etherscan', 'View the transaction on Etherscan')}
          </ExternalAnchor>
        </p>
      )}
    </div>
  )
}

function StatusText({ state }: { state: TxState }) {
  const { t } = useI18n()
  switch (state.status) {
    case 'idle':
      return <p className="text-muted">{t('En attente.', 'Waiting.')}</p>
    case 'signing':
    case 'pending':
      return <TxProgress status={state.status} />
    case 'confirmed':
      return (
        <p className="flex gap-2 font-semibold text-ok">
          <CircleCheck className="mt-0.5 size-5 shrink-0" />
          <span>{t(`Confirmé : n° ${state.id}`, `Confirmed: #${state.id}`)}</span>
        </p>
      )
    case 'failed':
      return (
        <p role="alert" className="flex gap-2 font-semibold text-bad">
          <CircleX className="mt-0.5 size-5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{t(state.message)}</span>
        </p>
      )
  }
}

/** Ce qu'on attend : d'abord l'utilisateur (signature), puis le réseau (confirmation). */
export function TxProgress({ status }: { status: 'signing' | 'pending' }) {
  const { t } = useI18n()
  const signed = status === 'pending'
  const active = 'font-semibold text-ink'
  return (
    <ol role="status" className="space-y-2">
      <li className={`flex gap-2 ${signed ? 'text-muted' : active}`}>
        {signed ? <CircleCheck className={iconClass} /> : <LoaderCircle className={`${iconClass} animate-spin`} />}
        {signed
          ? t('Transaction signée et envoyée', 'Transaction signed and sent')
          : t('À vous : confirmez la transaction dans MetaMask', 'Your turn: confirm the transaction in MetaMask')}
      </li>
      <li className={`flex gap-2 ${signed ? active : 'text-muted'}`}>
        {signed ? <LoaderCircle className={`${iconClass} animate-spin`} /> : <Circle className={iconClass} />}
        {signed
          ? t(
              'Le réseau Sepolia confirme la transaction : rien à faire',
              'The Sepolia network is confirming the transaction: nothing to do',
            )
          : t('Confirmation par le réseau Sepolia', 'Confirmation by the Sepolia network')}
      </li>
    </ol>
  )
}

const iconClass = 'mt-0.5 size-5 shrink-0 text-brand'
