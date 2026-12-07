import { Link, useParams } from 'react-router-dom'
import { HashDisplay } from '../components/HashDisplay.tsx'
import { AddressLink, CardRow, DetailList, Fact, Row, TxLink } from '../components/RecordDetails.tsx'
import { RecordHeader } from '../components/RecordHeader.tsx'
import { primaryButton, sectionTitle } from '../components/styles.ts'
import { getWarnings } from '../components/warnings.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { formatDate, parseId } from '../lib/format.ts'
import { useI18n } from '../lib/i18n.ts'
import { getApi, getRegistry, loadDatasetDetails, type DatasetDetails } from '../services/index.ts'
import { InvalidId } from './InvalidId.tsx'
import { LoadError, Loading, NotRegistered } from './detailStates.tsx'

export function DatasetDetail() {
  const id = parseId(useParams().id)
  if (id === null) return <InvalidId kind="dataset" />
  return <DatasetDetailContent key={id.toString()} id={id} />
}

function DatasetDetailContent({ id }: { id: bigint }) {
  const { t } = useI18n()
  const title = t(`Dataset n° ${id}`, `Dataset #${id}`)
  const { state, reload } = useAsync(
    () => loadDatasetDetails(id, { registry: getRegistry(), api: getApi() }),
    id.toString(),
  )

  if (state.status === 'loading') return <Loading title={title} />
  if (state.status === 'error') return <LoadError title={title} message={state.message} onRetry={reload} />
  if (state.data === null) return <NotRegistered title={title} kind="dataset" />
  return <DatasetView details={state.data} />
}

function DatasetView({ details }: { details: DatasetDetails }) {
  const { lang, t } = useI18n()
  const { dataset, card } = details
  return (
    <div className="space-y-10">
      <RecordHeader
        title={dataset.name}
        subtitle={t(
          `Dataset n° ${dataset.id} enregistré sur Sepolia.`,
          `Dataset #${dataset.id}, registered on Sepolia.`,
        )}
        hash={dataset.dataHash}
        warnings={getWarnings(card)}
      >
        <Fact label={t('Créateur', 'Creator')}>
          <AddressLink address={dataset.creator} />
        </Fact>
        <Fact label={t("Date d'enregistrement", 'Registration date')}>{formatDate(dataset.registeredAt, lang)}</Fact>
      </RecordHeader>

      <section className="space-y-4">
        <h2 className={sectionTitle}>{t("Détails de l'enregistrement", 'Registration details')}</h2>
        <DetailList>
          <Row label="Dataset card">
            <CardRow card={card} uri={dataset.cardURI} />
          </Row>
          <Row label="Transaction">
            <TxLink txHash={dataset.registrationTx} />
          </Row>
          <Row label={t('Empreinte des données', 'Data fingerprint')}>
            <HashDisplay value={dataset.dataHash} />
          </Row>
          <Row label={t('Empreinte de la card', 'Card fingerprint')}>
            <HashDisplay value={dataset.cardHash} />
          </Row>
        </DetailList>
      </section>

      <Link to="/verify" className={primaryButton}>
        {t('Vérifier un fichier de données', 'Verify a data file')}
      </Link>
    </div>
  )
}
