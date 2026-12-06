import { Link, useParams } from 'react-router-dom'
import { HashDisplay } from '../components/HashDisplay.tsx'
import { AddressLink, CardRow, DetailList, Fact, Row, TxLink } from '../components/RecordDetails.tsx'
import { RecordHeader } from '../components/RecordHeader.tsx'
import { primaryButton, sectionTitle } from '../components/styles.ts'
import { getWarnings } from '../components/warnings.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { formatDate, parseId } from '../lib/format.ts'
import { getApi, getRegistry, loadDatasetDetails, type DatasetDetails } from '../services/index.ts'
import { InvalidId } from './InvalidId.tsx'
import { LoadError, Loading, NotRegistered } from './detailStates.tsx'

export function DatasetDetail() {
  const id = parseId(useParams().id)
  if (id === null) return <InvalidId kind="dataset" />
  return <DatasetDetailContent key={id.toString()} id={id} />
}

function DatasetDetailContent({ id }: { id: bigint }) {
  const { state, reload } = useAsync(
    () => loadDatasetDetails(id, { registry: getRegistry(), api: getApi() }),
    id.toString(),
  )

  if (state.status === 'loading') return <Loading title={`Dataset n° ${id}`} />
  if (state.status === 'error') return <LoadError title={`Dataset n° ${id}`} message={state.message} onRetry={reload} />
  if (state.data === null) return <NotRegistered title={`Dataset n° ${id}`} kind="dataset" />
  return <DatasetView details={state.data} />
}

function DatasetView({ details }: { details: DatasetDetails }) {
  const { dataset, card } = details
  return (
    <div className="space-y-10">
      <RecordHeader
        title={dataset.name}
        subtitle={`Dataset n° ${dataset.id} enregistré sur Sepolia.`}
        hash={dataset.dataHash}
        warnings={getWarnings(card)}
      >
        <Fact label="Créateur">
          <AddressLink address={dataset.creator} />
        </Fact>
        <Fact label="Date d'enregistrement">{formatDate(dataset.registeredAt)}</Fact>
      </RecordHeader>

      <section className="space-y-4">
        <h2 className={sectionTitle}>Détails de l'enregistrement</h2>
        <DetailList>
          <Row label="Dataset card">
            <CardRow card={card} uri={dataset.cardURI} />
          </Row>
          <Row label="Transaction">
            <TxLink txHash={dataset.registrationTx} />
          </Row>
          <Row label="Empreinte des données">
            <HashDisplay value={dataset.dataHash} />
          </Row>
          <Row label="Empreinte de la card">
            <HashDisplay value={dataset.cardHash} />
          </Row>
        </DetailList>
      </section>

      <Link to="/verify" className={primaryButton}>
        Vérifier un fichier de données
      </Link>
    </div>
  )
}
