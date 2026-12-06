import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { formatDate } from '../lib/format.ts'
import { explorerAddressUrl, explorerTxUrl } from '../lib/network.ts'
import type { VerificationResult } from '../services/index.ts'
import type { TxHash } from '../services/registry.ts'
import { HashDisplay } from './HashDisplay.tsx'
import { AddressLink, Badge, CardRow, DetailList, Row } from './RecordDetails.tsx'

const linkClass = 'text-indigo-600 underline hover:text-indigo-800'

type VerifiedResult = Extract<VerificationResult, { verified: true }>

/** Écran de résultat d'une vérification : « Vérifié » (modèle ou dataset) ou « Non vérifié ». */
export function VerificationReport({ result }: { result: VerificationResult }) {
  if (!result.verified) return <NotVerified result={result} />
  return result.kind === 'model' ? <ModelVerified result={result} /> : <DatasetVerified result={result} />
}

function NotVerified({ result }: { result: Extract<VerificationResult, { verified: false }> }) {
  return (
    <section className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold text-red-800">
        <span aria-hidden="true">✗</span> Non vérifié
      </h2>
      <p className="mt-2 text-red-900">
        Le fichier <strong className="break-all">{result.fileName}</strong> ne correspond à aucun modèle ni
        dataset enregistré : il a été modifié ou n'a jamais été publié.
      </p>
      <p className="mt-1 text-sm text-red-800">
        La moindre modification, même d'un seul octet, change complètement l'empreinte.
      </p>
      <div className="mt-4">
        <p className="mb-1 text-sm font-medium text-red-900">Empreinte SHA-256 calculée</p>
        <HashDisplay value={result.fileHash} />
      </div>
    </section>
  )
}

/** Bandeau vert commun aux deux types de fichier. */
function VerifiedBanner({ fileName, children }: { fileName: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold text-emerald-800">
        <span aria-hidden="true">✓</span> Vérifié
      </h2>
      <p className="mt-2 text-emerald-900">
        Le fichier <strong className="break-all">{fileName}</strong> correspond exactement {children} enregistré sur
        la blockchain.
      </p>
    </div>
  )
}

/** Lien Etherscan vers la transaction d'enregistrement, ou à défaut vers le créateur. */
function EtherscanLink({ registrationTx, creator }: { registrationTx: TxHash | null; creator: string }) {
  const { href, label } = registrationTx
    ? { href: explorerTxUrl(registrationTx), label: 'Voir la transaction sur Etherscan' }
    : { href: explorerAddressUrl(creator), label: 'Voir le créateur sur Etherscan' }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
      {label} ↗
    </a>
  )
}

function ModelVerified({ result }: { result: Extract<VerifiedResult, { kind: 'model' }> }) {
  const { model, dataset, card } = result

  return (
    <section className="space-y-4">
      <VerifiedBanner fileName={result.fileName}>au modèle n° {model.id.toString()}</VerifiedBanner>

      {model.deprecated && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-semibold">Modèle déprécié par son créateur</p>
          <p className="mt-1 text-sm">
            {model.deprecationReason || 'Aucune raison indiquée.'} Le fichier est authentique mais ne
            devrait plus être utilisé.
          </p>
        </div>
      )}

      <DetailList>
        <Row label="Type">Fichier de poids d'un modèle</Row>
        <Row label="Nom">{model.name}</Row>
        <Row label="Version">{model.version}</Row>
        <Row label="Créateur">
          <AddressLink address={model.creator} />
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
          <CardRow card={card} uri={model.cardURI} />
        </Row>
        <Row label="Empreinte du fichier">
          <HashDisplay value={result.fileHash} />
        </Row>
      </DetailList>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link to={`/models/${model.id}`} className={linkClass}>
          Voir la fiche du modèle
        </Link>
        <EtherscanLink registrationTx={model.registrationTx} creator={model.creator} />
      </div>
    </section>
  )
}

function DatasetVerified({ result }: { result: Extract<VerifiedResult, { kind: 'dataset' }> }) {
  const { dataset, card } = result

  return (
    <section className="space-y-4">
      <VerifiedBanner fileName={result.fileName}>au dataset n° {dataset.id.toString()}</VerifiedBanner>

      <DetailList>
        <Row label="Type">Fichier de données d'un dataset</Row>
        <Row label="Nom">{dataset.name}</Row>
        <Row label="Créateur">
          <AddressLink address={dataset.creator} />
        </Row>
        <Row label="Date d'enregistrement">{formatDate(dataset.registeredAt)}</Row>
        <Row label="Intégrité de la card">
          <CardRow card={card} uri={dataset.cardURI} />
        </Row>
        <Row label="Empreinte du fichier">
          <HashDisplay value={result.fileHash} />
        </Row>
      </DetailList>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link to={`/datasets/${dataset.id}`} className={linkClass}>
          Voir la fiche du dataset
        </Link>
        <EtherscanLink registrationTx={dataset.registrationTx} creator={dataset.creator} />
      </div>
    </section>
  )
}
