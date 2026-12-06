import { Link } from 'react-router-dom'
import { formatDate } from '../lib/format.ts'
import { explorerAddressUrl, explorerTxUrl } from '../lib/network.ts'
import type { CardIntegrity, VerificationResult } from '../services/index.ts'
import type { TxHash } from '../services/registry.ts'
import { Alert } from './Alert.tsx'
import { ModelStatusBadge } from './Badge.tsx'
import { HashDisplay } from './HashDisplay.tsx'
import { AddressLink, CardRow, DetailList, ExternalAnchor, Fact, FactList, Row } from './RecordDetails.tsx'
import { linkClass, panelClass } from './styles.ts'
import { Verdict } from './Verdict.tsx'
import { getWarnings } from './warnings.ts'

type VerifiedResult = Extract<VerificationResult, { verified: true }>

const reportClass = `overflow-hidden ${panelClass}`
const detailsClass = 'space-y-8 p-6 sm:px-10 sm:py-8'

/** Écran de résultat d'une vérification : « Vérifié » (modèle ou dataset) ou « Non vérifié ». */
export function VerificationReport({ result }: { result: VerificationResult }) {
  if (!result.verified) return <NotVerified result={result} />
  return result.kind === 'model' ? <ModelVerified result={result} /> : <DatasetVerified result={result} />
}

function NotVerified({ result }: { result: Extract<VerificationResult, { verified: false }> }) {
  return (
    <section className={reportClass}>
      <Verdict verified={false} fileHash={result.fileHash}>
        Le fichier <strong className="wrap-anywhere">{result.fileName}</strong> ne correspond à aucun modèle ni
        dataset enregistré : il a été modifié ou n'a jamais été publié.
      </Verdict>
      <div className={detailsClass}>
        <p className="text-lg">La moindre modification, même d'un seul octet, change complètement l'empreinte.</p>
        <div>
          <p className="mb-1 text-muted">Empreinte SHA-256 calculée</p>
          <HashDisplay value={result.fileHash} />
        </div>
      </div>
    </section>
  )
}

function ModelVerified({ result }: { result: Extract<VerifiedResult, { kind: 'model' }> }) {
  const { model, dataset, card } = result

  return (
    <section className={reportClass}>
      <Verdict verified fileHash={result.fileHash} warnings={getWarnings(card, model)}>
        Le fichier <strong className="wrap-anywhere">{result.fileName}</strong> correspond exactement au modèle
        n°&nbsp;{model.id.toString()} enregistré sur la blockchain.
      </Verdict>

      <div className={detailsClass}>
        <FactList>
          <Fact label="Nom">{model.name}</Fact>
          <Fact label="Version">{model.version}</Fact>
          <Fact label="Créateur">
            <AddressLink address={model.creator} />
          </Fact>
          <Fact label="Date d'enregistrement">{formatDate(model.registeredAt)}</Fact>
        </FactList>

        <CardUnchecked card={card} />

        <DetailList>
          <Row label="Statut">
            <ModelStatusBadge deprecated={model.deprecated} />
          </Row>
          <Row label="Intégrité de la card">
            <CardRow card={card} uri={model.cardURI} />
          </Row>
          <Row label="Dataset lié">
            {model.datasetId === 0n ? (
              'Aucun'
            ) : (
              <Link to={`/datasets/${model.datasetId}`} className={linkClass}>
                {dataset ? `${dataset.name} (n° ${dataset.id})` : `Dataset n° ${model.datasetId}`}
              </Link>
            )}
          </Row>
          <Row label="Type">Fichier de poids d'un modèle</Row>
          <Row label="Empreinte du fichier">
            <HashDisplay value={result.fileHash} />
          </Row>
        </DetailList>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Link to={`/models/${model.id}`} className={linkClass}>
            Voir la fiche du modèle
          </Link>
          <EtherscanLink registrationTx={model.registrationTx} creator={model.creator} />
        </div>
      </div>
    </section>
  )
}

function DatasetVerified({ result }: { result: Extract<VerifiedResult, { kind: 'dataset' }> }) {
  const { dataset, card } = result

  return (
    <section className={reportClass}>
      <Verdict verified fileHash={result.fileHash} warnings={getWarnings(card)}>
        Le fichier <strong className="wrap-anywhere">{result.fileName}</strong> correspond exactement au dataset
        n°&nbsp;{dataset.id.toString()} enregistré sur la blockchain.
      </Verdict>

      <div className={detailsClass}>
        <FactList>
          <Fact label="Nom">{dataset.name}</Fact>
          <Fact label="Créateur">
            <AddressLink address={dataset.creator} />
          </Fact>
          <Fact label="Date d'enregistrement">{formatDate(dataset.registeredAt)}</Fact>
        </FactList>

        <CardUnchecked card={card} />

        <DetailList>
          <Row label="Intégrité de la card">
            <CardRow card={card} uri={dataset.cardURI} />
          </Row>
          <Row label="Type">Fichier de données d'un dataset</Row>
          <Row label="Empreinte du fichier">
            <HashDisplay value={result.fileHash} />
          </Row>
        </DetailList>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Link to={`/datasets/${dataset.id}`} className={linkClass}>
            Voir la fiche du dataset
          </Link>
          <EtherscanLink registrationTx={dataset.registrationTx} creator={dataset.creator} />
        </div>
      </div>
    </section>
  )
}

/** Card injoignable : le fichier est vérifié, mais on n'a pas pu contrôler sa description. */
function CardUnchecked({ card }: { card: CardIntegrity }) {
  if (card.status !== 'unavailable') return null
  return (
    <Alert tone="warn" title="Card non contrôlée">
      Le fichier est bien authentique, mais sa card n'a pas pu être téléchargée pour être comparée à l'empreinte
      enregistrée.
    </Alert>
  )
}

/** Lien Etherscan vers la transaction d'enregistrement, ou à défaut vers le créateur. */
function EtherscanLink({ registrationTx, creator }: { registrationTx: TxHash | null; creator: string }) {
  return registrationTx ? (
    <ExternalAnchor href={explorerTxUrl(registrationTx)}>Voir la transaction sur Etherscan</ExternalAnchor>
  ) : (
    <ExternalAnchor href={explorerAddressUrl(creator)}>Voir le créateur sur Etherscan</ExternalAnchor>
  )
}
