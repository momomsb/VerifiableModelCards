import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, shortenAddress } from '../lib/format.ts'
import { explorerAddressUrl, explorerTxUrl } from '../lib/network.ts'
import type { CardIntegrity, VerificationResult } from '../services/index.ts'
import { HashDisplay } from './HashDisplay.tsx'

const linkClass = 'text-indigo-600 underline hover:text-indigo-800'

/** Écran de résultat d'une vérification : « Vérifié » ou « Non vérifié ». */
export function VerificationReport({ result }: { result: VerificationResult }) {
  return result.verified ? <Verified result={result} /> : <NotVerified result={result} />
}

function NotVerified({ result }: { result: Extract<VerificationResult, { verified: false }> }) {
  return (
    <section className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold text-red-800">
        <span aria-hidden="true">✗</span> Non vérifié
      </h2>
      <p className="mt-2 text-red-900">
        Le fichier <strong className="break-all">{result.fileName}</strong> ne correspond à aucun modèle
        enregistré : il a été modifié ou n'a jamais été publié.
      </p>
      <p className="mt-1 text-sm text-red-800">
        La moindre modification, même d'un seul octet, change complètement l'empreinte.
      </p>
      <div className="mt-4">
        <p className="mb-1 text-sm font-medium text-red-900">Empreinte SHA-256 calculée</p>
        <HashDisplay value={result.weightsHash} />
      </div>
    </section>
  )
}

function Verified({ result }: { result: Extract<VerificationResult, { verified: true }> }) {
  const { model, dataset, card } = result
  const etherscan = model.registrationTx
    ? { href: explorerTxUrl(model.registrationTx), label: 'Voir la transaction sur Etherscan' }
    : { href: explorerAddressUrl(model.creator), label: 'Voir le créateur sur Etherscan' }

  return (
    <section className="space-y-4">
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-emerald-800">
          <span aria-hidden="true">✓</span> Vérifié
        </h2>
        <p className="mt-2 text-emerald-900">
          Le fichier <strong className="break-all">{result.fileName}</strong> correspond exactement au
          modèle n° {model.id.toString()} enregistré sur la blockchain.
        </p>
      </div>

      {model.deprecated && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-semibold">Modèle déprécié par son créateur</p>
          <p className="mt-1 text-sm">
            {model.deprecationReason || 'Aucune raison indiquée.'} Le fichier est authentique mais ne
            devrait plus être utilisé.
          </p>
        </div>
      )}

      <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        <Row label="Nom">{model.name}</Row>
        <Row label="Version">{model.version}</Row>
        <Row label="Créateur">
          <a href={explorerAddressUrl(model.creator)} target="_blank" rel="noreferrer" title={model.creator} className={`font-mono ${linkClass}`}>
            {shortenAddress(model.creator)}
          </a>
        </Row>
        <Row label="Date d'enregistrement">{formatDate(model.registeredAt)}</Row>
        <Row label="Dataset lié">
          {model.datasetId === 0n ? (
            'Aucun'
          ) : (
            <Link to={`/datasets/${model.datasetId}`} className={linkClass}>
              {dataset ? `${dataset.name} (n° ${dataset.id})` : `Dataset n° ${model.datasetId}`}
            </Link>
          )}
        </Row>
        <Row label="Statut">
          {model.deprecated ? (
            <Badge tone="amber">Déprécié</Badge>
          ) : (
            <Badge tone="emerald">Actif</Badge>
          )}
        </Row>
        <Row label="Intégrité de la card">
          <CardIntegrityView card={card} />
          <p className="mt-1 break-all text-xs text-slate-500">{model.cardURI}</p>
        </Row>
        <Row label="Empreinte du fichier">
          <HashDisplay value={result.weightsHash} />
        </Row>
      </dl>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link to={`/models/${model.id}`} className={linkClass}>
          Voir la fiche du modèle
        </Link>
        <a href={etherscan.href} target="_blank" rel="noreferrer" className={linkClass}>
          {etherscan.label} ↗
        </a>
      </div>
    </section>
  )
}

function CardIntegrityView({ card }: { card: CardIntegrity }) {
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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-900">{children}</dd>
    </div>
  )
}

function Badge({ tone, children }: { tone: 'amber' | 'emerald'; children: ReactNode }) {
  const colors = tone === 'amber' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors}`}>{children}</span>
}
