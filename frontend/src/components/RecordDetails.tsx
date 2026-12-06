import type { ReactNode } from 'react'
import { shortenAddress } from '../lib/format.ts'
import { explorerAddressUrl, explorerTxUrl } from '../lib/network.ts'
import type { CardIntegrity } from '../services/index.ts'
import { linkClass } from './styles.ts'

/*
 * Éléments d'affichage partagés par le rapport de vérification et les fiches
 * modèle / dataset : liste de détails, badge, liens Etherscan, intégrité de la card.
 */

/** Liste de détails (dl) encadrée ; les enfants sont des <Row>. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">{children}</dl>
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-900">{children}</dd>
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'amber' | 'emerald'; children: ReactNode }) {
  const colors = tone === 'amber' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors}`}>{children}</span>
}

/** Adresse abrégée, liée à sa page Etherscan. */
export function AddressLink({ address }: { address: string }) {
  return (
    <a href={explorerAddressUrl(address)} target="_blank" rel="noreferrer" title={address} className={`font-mono ${linkClass}`}>
      {shortenAddress(address)}
    </a>
  )
}

/** Transaction abrégée liée à Etherscan, ou mention « introuvable » si le RPC n'a pas pu la retrouver. */
export function TxLink({ txHash }: { txHash: string | null }) {
  if (!txHash) return <span className="text-slate-500">Non retrouvée par le nœud RPC</span>
  return (
    <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer" title={txHash} className={`font-mono ${linkClass}`}>
      {shortenAddress(txHash, 10, 8)} ↗
    </a>
  )
}

export function CardIntegrityView({ card }: { card: CardIntegrity }) {
  switch (card.status) {
    case 'valid':
      return (
        <p className="text-emerald-700">
          <span aria-hidden="true">✓ </span>Intacte : la card correspond à l'empreinte enregistrée.
        </p>
      )
    case 'mismatch':
      return (
        <p className="text-red-700">
          <span aria-hidden="true">✗ </span>Modifiée : la card publiée a changé depuis son enregistrement.
        </p>
      )
    case 'unavailable':
      return (
        <p className="text-amber-700">
          <span aria-hidden="true">⚠ </span>Impossible de vérifier : {card.message}
        </p>
      )
  }
}

/** Intégrité de la card suivie de son adresse (cliquable si http/https). */
export function CardRow({ card, uri }: { card: CardIntegrity; uri: string }) {
  return (
    <>
      <CardIntegrityView card={card} />
      {/^https?:\/\//.test(uri) ? (
        <a href={uri} target="_blank" rel="noreferrer" className="mt-1 block break-all text-xs text-indigo-700 underline">
          {uri}
        </a>
      ) : (
        <p className="mt-1 break-all text-xs text-slate-500">{uri}</p>
      )}
    </>
  )
}
