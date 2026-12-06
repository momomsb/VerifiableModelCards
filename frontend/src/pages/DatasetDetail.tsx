import { Link, useParams } from 'react-router-dom'
import { HashDisplay } from '../components/HashDisplay.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { AddressLink, CardRow, DetailList, Row, TxLink } from '../components/RecordDetails.tsx'
import { linkClass } from '../components/styles.ts'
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
    <div className="space-y-6">
      <PageHeader title={dataset.name}>
        <p>Dataset n° {dataset.id.toString()} enregistré sur Sepolia.</p>
      </PageHeader>

      <DetailList>
        <Row label="Créateur">
          <AddressLink address={dataset.creator} />
        </Row>
        <Row label="Date d'enregistrement">{formatDate(dataset.registeredAt)}</Row>
        <Row label="Transaction">
          <TxLink txHash={dataset.registrationTx} />
        </Row>
        <Row label="Dataset card">
          <CardRow card={card} uri={dataset.cardURI} />
        </Row>
        <Row label="Empreinte des données">
          <HashDisplay value={dataset.dataHash} />
        </Row>
        <Row label="Empreinte de la card">
          <HashDisplay value={dataset.cardHash} />
        </Row>
      </DetailList>

      <Link to="/verify" className={linkClass}>
        Vérifier un fichier de données
      </Link>
    </div>
  )
}
