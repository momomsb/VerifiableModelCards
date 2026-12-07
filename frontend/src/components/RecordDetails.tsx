import { CircleCheck, ExternalLink, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { shortenAddress } from '../lib/format.ts'
import { text, useI18n, type Localized } from '../lib/i18n.ts'
import { explorerAddressUrl, explorerTxUrl } from '../lib/network.ts'
import type { CardIntegrity } from '../services/index.ts'
import { linkClass } from './styles.ts'

/*
 * Éléments d'affichage partagés par le rapport de vérification, les fiches modèle / dataset
 * et l'assistant de publication : informations, liens Etherscan, intégrité de la card.
 */

/** Informations principales, en grand ; les enfants sont des <Fact>. */
export function FactList({ children }: { children: ReactNode }) {
  return <dl className="flex flex-wrap gap-x-12 gap-y-5">{children}</dl>
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold text-ink wrap-anywhere">{children}</dd>
    </div>
  )
}

/** Informations secondaires, une par ligne ; les enfants sont des <Row>. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-line border-y border-line">{children}</dl>
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-ink wrap-anywhere">{children}</dd>
    </div>
  )
}

/** Lien vers un autre site, ouvert dans un nouvel onglet. */
export function ExternalAnchor({ href, title, children }: { href: string; title?: string; children: ReactNode }) {
  return (
    <a href={href} title={title} target="_blank" rel="noreferrer" className={`wrap-anywhere ${linkClass}`}>
      {children}
      <ExternalLink className="ml-1 inline size-[0.8em] align-baseline" />
    </a>
  )
}

/** Adresse abrégée, liée à sa page Etherscan. */
export function AddressLink({ address }: { address: string }) {
  return (
    <ExternalAnchor href={explorerAddressUrl(address)} title={address}>
      {shortenAddress(address)}
    </ExternalAnchor>
  )
}

/** Transaction abrégée liée à Etherscan, ou mention « introuvable » si le RPC n'a pas pu la retrouver. */
export function TxLink({ txHash }: { txHash: string | null }) {
  const { t } = useI18n()
  if (!txHash) {
    return <span className="text-muted">{t('Non retrouvée par le nœud RPC', 'Not found by the RPC node')}</span>
  }
  return (
    <ExternalAnchor href={explorerTxUrl(txHash)} title={txHash}>
      {shortenAddress(txHash, 10, 8)}
    </ExternalAnchor>
  )
}

function cardText(card: CardIntegrity): Localized {
  switch (card.status) {
    case 'valid':
      return text(
        "Intacte : la card correspond à l'empreinte enregistrée.",
        'Intact: the card matches the registered fingerprint.',
      )
    case 'mismatch':
      return text(
        'Modifiée : la card publiée a changé depuis son enregistrement.',
        'Modified: the published card has changed since it was registered.',
      )
    case 'unavailable':
      return text(`Impossible de vérifier : ${card.message.fr}`, `Could not check: ${card.message.en}`)
  }
}

/** Intégrité de la card suivie de son adresse (cliquable si http/https). */
export function CardRow({ card, uri }: { card: CardIntegrity; uri: string }) {
  const { t } = useI18n()
  const valid = card.status === 'valid'
  const Icon = valid ? CircleCheck : TriangleAlert
  return (
    <>
      <p className={`flex gap-2 font-semibold ${valid ? 'text-ok' : 'text-warn'}`}>
        <Icon className="mt-0.5 size-5 shrink-0" />
        <span className="min-w-0">{t(cardText(card))}</span>
      </p>
      <p className="mt-1 text-sm text-muted">
        {/^https?:\/\//.test(uri) ? <ExternalAnchor href={uri}>{uri}</ExternalAnchor> : uri}
      </p>
    </>
  )
}
