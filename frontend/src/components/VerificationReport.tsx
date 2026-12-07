import { Link } from 'react-router-dom'
import { formatDate } from '../lib/format.ts'
import { useI18n } from '../lib/i18n.ts'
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
  const { t } = useI18n()
  return (
    <section className={reportClass}>
      <Verdict verified={false} fileHash={result.fileHash}>
        {t('Le fichier', 'The file')} <strong className="wrap-anywhere">{result.fileName}</strong>{' '}
        {t(
          "ne correspond à aucun modèle ni dataset enregistré : il a été modifié ou n'a jamais été publié.",
          'does not match any registered model or dataset: it was modified or never published.',
        )}
      </Verdict>
      <div className={detailsClass}>
        <p className="text-lg">
          {t(
            "La moindre modification, même d'un seul octet, change complètement l'empreinte.",
            'Any change, even a single byte, gives a completely different fingerprint.',
          )}
        </p>
        <div>
          <p className="mb-1 text-muted">{t('Empreinte SHA-256 calculée', 'Computed SHA-256 fingerprint')}</p>
          <HashDisplay value={result.fileHash} />
        </div>
      </div>
    </section>
  )
}

function ModelVerified({ result }: { result: Extract<VerifiedResult, { kind: 'model' }> }) {
  const { lang, t } = useI18n()
  const { model, dataset, card } = result
  const no = t('n°\u00a0', '#')

  return (
    <section className={reportClass}>
      <Verdict verified fileHash={result.fileHash} warnings={getWarnings(card, model)}>
        {t('Le fichier', 'The file')} <strong className="wrap-anywhere">{result.fileName}</strong>{' '}
        {t(
          `correspond exactement au modèle n°\u00a0${model.id} enregistré sur la blockchain.`,
          `exactly matches model #${model.id} registered on the blockchain.`,
        )}
      </Verdict>

      <div className={detailsClass}>
        <FactList>
          <Fact label={t('Nom', 'Name')}>{model.name}</Fact>
          <Fact label="Version">{model.version}</Fact>
          <Fact label={t('Créateur', 'Creator')}>
            <AddressLink address={model.creator} />
          </Fact>
          <Fact label={t("Date d'enregistrement", 'Registration date')}>{formatDate(model.registeredAt, lang)}</Fact>
        </FactList>

        <CardUnchecked card={card} />

        <DetailList>
          <Row label={t('Statut', 'Status')}>
            <ModelStatusBadge deprecated={model.deprecated} />
          </Row>
          <Row label={t('Intégrité de la card', 'Card integrity')}>
            <CardRow card={card} uri={model.cardURI} />
          </Row>
          <Row label={t('Dataset lié', 'Linked dataset')}>
            {model.datasetId === 0n ? (
              t('Aucun', 'None')
            ) : (
              <Link to={`/datasets/${model.datasetId}`} className={linkClass}>
                {dataset ? `${dataset.name} (${no}${dataset.id})` : `Dataset ${no}${model.datasetId}`}
              </Link>
            )}
          </Row>
          <Row label="Type">{t("Fichier de poids d'un modèle", 'Model weights file')}</Row>
          <Row label={t('Empreinte du fichier', 'File fingerprint')}>
            <HashDisplay value={result.fileHash} />
          </Row>
        </DetailList>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Link to={`/models/${model.id}`} className={linkClass}>
            {t('Voir la fiche du modèle', 'View the model page')}
          </Link>
          <EtherscanLink registrationTx={model.registrationTx} creator={model.creator} />
        </div>
      </div>
    </section>
  )
}

function DatasetVerified({ result }: { result: Extract<VerifiedResult, { kind: 'dataset' }> }) {
  const { lang, t } = useI18n()
  const { dataset, card } = result

  return (
    <section className={reportClass}>
      <Verdict verified fileHash={result.fileHash} warnings={getWarnings(card)}>
        {t('Le fichier', 'The file')} <strong className="wrap-anywhere">{result.fileName}</strong>{' '}
        {t(
          `correspond exactement au dataset n°\u00a0${dataset.id} enregistré sur la blockchain.`,
          `exactly matches dataset #${dataset.id} registered on the blockchain.`,
        )}
      </Verdict>

      <div className={detailsClass}>
        <FactList>
          <Fact label={t('Nom', 'Name')}>{dataset.name}</Fact>
          <Fact label={t('Créateur', 'Creator')}>
            <AddressLink address={dataset.creator} />
          </Fact>
          <Fact label={t("Date d'enregistrement", 'Registration date')}>{formatDate(dataset.registeredAt, lang)}</Fact>
        </FactList>

        <CardUnchecked card={card} />

        <DetailList>
          <Row label={t('Intégrité de la card', 'Card integrity')}>
            <CardRow card={card} uri={dataset.cardURI} />
          </Row>
          <Row label="Type">{t("Fichier de données d'un dataset", 'Dataset data file')}</Row>
          <Row label={t('Empreinte du fichier', 'File fingerprint')}>
            <HashDisplay value={result.fileHash} />
          </Row>
        </DetailList>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Link to={`/datasets/${dataset.id}`} className={linkClass}>
            {t('Voir la fiche du dataset', 'View the dataset page')}
          </Link>
          <EtherscanLink registrationTx={dataset.registrationTx} creator={dataset.creator} />
        </div>
      </div>
    </section>
  )
}

/** Card injoignable : le fichier est vérifié, mais on n'a pas pu contrôler sa description. */
function CardUnchecked({ card }: { card: CardIntegrity }) {
  const { t } = useI18n()
  if (card.status !== 'unavailable') return null
  return (
    <Alert tone="warn" title={t('Card non contrôlée', 'Card not checked')}>
      {t(
        "Le fichier est bien authentique, mais sa card n'a pas pu être téléchargée pour être comparée à l'empreinte enregistrée.",
        'The file is authentic, but its card could not be downloaded and compared with the registered fingerprint.',
      )}
    </Alert>
  )
}

/** Lien Etherscan vers la transaction d'enregistrement, ou à défaut vers le créateur. */
function EtherscanLink({ registrationTx, creator }: { registrationTx: TxHash | null; creator: string }) {
  const { t } = useI18n()
  return registrationTx ? (
    <ExternalAnchor href={explorerTxUrl(registrationTx)}>
      {t('Voir la transaction sur Etherscan', 'View the transaction on Etherscan')}
    </ExternalAnchor>
  ) : (
    <ExternalAnchor href={explorerAddressUrl(creator)}>
      {t('Voir le créateur sur Etherscan', 'View the creator on Etherscan')}
    </ExternalAnchor>
  )
}
