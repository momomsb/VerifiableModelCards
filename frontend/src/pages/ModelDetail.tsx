import { BadgeCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ModelStatusBadge } from '../components/Badge.tsx'
import { DeprecatePanel } from '../components/DeprecatePanel.tsx'
import { HashDisplay } from '../components/HashDisplay.tsx'
import { Lineage } from '../components/Lineage.tsx'
import {
  AddressLink,
  CardRow,
  DetailList,
  ExternalAnchor,
  Fact,
  FactList,
  Row,
  TxLink,
} from '../components/RecordDetails.tsx'
import { RecordHeader } from '../components/RecordHeader.tsx'
import { panelClass, primaryButton, sectionTitle } from '../components/styles.ts'
import { getWarnings } from '../components/warnings.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { formatDate, parseId } from '../lib/format.ts'
import {
  getApi,
  getRegistry,
  loadModelDetails,
  type AttestationRecord,
  type ModelDetails,
} from '../services/index.ts'
import { InvalidId } from './InvalidId.tsx'
import { LoadError, Loading, NotRegistered } from './detailStates.tsx'

export function ModelDetail() {
  const id = parseId(useParams().id)
  if (id === null) return <InvalidId kind="modèle" />
  // `key` : un composant neuf par ID, pour repartir d'un état propre en changeant de modèle.
  return <ModelDetailContent key={id.toString()} id={id} />
}

function ModelDetailContent({ id }: { id: bigint }) {
  const { state, reload } = useAsync(
    () => loadModelDetails(id, { registry: getRegistry(), api: getApi() }),
    id.toString(),
  )

  if (state.status === 'loading') return <Loading title={`Modèle n° ${id}`} />
  if (state.status === 'error') return <LoadError title={`Modèle n° ${id}`} message={state.message} onRetry={reload} />
  if (state.data === null) return <NotRegistered title={`Modèle n° ${id}`} kind="modèle" />
  return <ModelView details={state.data} onDeprecated={reload} />
}

function ModelView({ details, onDeprecated }: { details: ModelDetails; onDeprecated: () => void }) {
  const { model, dataset, parent, attestations, card } = details

  return (
    <div className="space-y-10">
      <RecordHeader
        title={`${model.name} ${model.version}`}
        subtitle={`Modèle n° ${model.id} enregistré sur Sepolia.`}
        hash={model.weightsHash}
        warnings={getWarnings(card, model)}
      >
        <Fact label="Statut">
          <ModelStatusBadge deprecated={model.deprecated} />
        </Fact>
        <Fact label="Créateur">
          <AddressLink address={model.creator} />
        </Fact>
        <Fact label="Date d'enregistrement">{formatDate(model.registeredAt)}</Fact>
      </RecordHeader>

      <Lineage model={model} dataset={dataset} parent={parent} />

      <Attestations list={attestations} />

      <section className="space-y-4">
        <h2 className={sectionTitle}>Détails de l'enregistrement</h2>
        <DetailList>
          <Row label="Model card">
            <CardRow card={card} uri={model.cardURI} />
          </Row>
          <Row label="Transaction">
            <TxLink txHash={model.registrationTx} />
          </Row>
          <Row label="Empreinte des poids">
            <HashDisplay value={model.weightsHash} />
          </Row>
          <Row label="Empreinte de la card">
            <HashDisplay value={model.cardHash} />
          </Row>
        </DetailList>
      </section>

      <DeprecatePanel registry={getRegistry()} model={model} onDeprecated={onDeprecated} />

      <Link to="/verify" className={primaryButton}>
        Vérifier un fichier de poids
      </Link>
    </div>
  )
}

function Attestations({ list }: { list: AttestationRecord[] }) {
  return (
    <section className="space-y-4">
      <h2 className={sectionTitle}>Attestations ({list.length})</h2>
      {list.length === 0 ? (
        <p className="text-muted">
          Aucun auditeur n'a encore attesté ce modèle. Seuls les comptes ayant le rôle auditeur peuvent le faire.
        </p>
      ) : (
        <ul className="space-y-4">
          {list.map((a, index) => (
            <li key={`${a.auditor}-${index}`} className={`flex gap-5 p-6 ${panelClass}`}>
              <BadgeCheck className="hidden size-12 shrink-0 text-brand sm:block" strokeWidth={1.5} />
              <div className="min-w-0 flex-1 space-y-5">
                <FactList>
                  <Fact label="Auditeur">
                    <AddressLink address={a.auditor} />
                  </Fact>
                  <Fact label="Date">{formatDate(a.attestedAt)}</Fact>
                </FactList>
                <DetailList>
                  <Row label="Rapport">
                    <ExternalAnchor href={a.reportURI}>{a.reportURI}</ExternalAnchor>
                  </Row>
                  <Row label="Empreinte du rapport">
                    <HashDisplay value={a.reportHash} />
                  </Row>
                </DetailList>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
