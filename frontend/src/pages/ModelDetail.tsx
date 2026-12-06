import { Link, useParams } from 'react-router-dom'
import { DeprecatePanel } from '../components/DeprecatePanel.tsx'
import { HashDisplay } from '../components/HashDisplay.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { AddressLink, Badge, CardRow, DetailList, Row, TxLink } from '../components/RecordDetails.tsx'
import { linkClass } from '../components/styles.ts'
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
    <div className="space-y-6">
      <PageHeader title={`${model.name} ${model.version}`}>
        <p>Modèle n° {model.id.toString()} enregistré sur Sepolia.</p>
      </PageHeader>

      {model.deprecated && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-semibold">Modèle déprécié par son créateur</p>
          <p className="mt-1 text-sm">
            {model.deprecationReason || 'Aucune raison indiquée.'} Il reste vérifiable mais ne devrait plus être
            utilisé.
          </p>
        </div>
      )}

      <DetailList>
        <Row label="Statut">
          {model.deprecated ? <Badge tone="amber">Déprécié</Badge> : <Badge tone="emerald">Actif</Badge>}
        </Row>
        <Row label="Créateur">
          <AddressLink address={model.creator} />
        </Row>
        <Row label="Date d'enregistrement">{formatDate(model.registeredAt)}</Row>
        <Row label="Transaction">
          <TxLink txHash={model.registrationTx} />
        </Row>
        <Row label="Dataset d'entraînement">
          <Link to={`/datasets/${model.datasetId}`} className={linkClass}>
            {dataset ? `${dataset.name} (n° ${dataset.id})` : `Dataset n° ${model.datasetId}`}
          </Link>
        </Row>
        <Row label="Modèle parent">
          {parent ? (
            <Link to={`/models/${parent.id}`} className={linkClass}>
              {parent.name} {parent.version} (n° {parent.id.toString()})
            </Link>
          ) : (
            'Aucun'
          )}
        </Row>
        <Row label="Model card">
          <CardRow card={card} uri={model.cardURI} />
        </Row>
        <Row label="Empreinte des poids">
          <HashDisplay value={model.weightsHash} />
        </Row>
        <Row label="Empreinte de la card">
          <HashDisplay value={model.cardHash} />
        </Row>
      </DetailList>

      <Attestations list={attestations} />

      <DeprecatePanel registry={getRegistry()} model={model} onDeprecated={onDeprecated} />

      <Link to="/verify" className={linkClass}>
        Vérifier un fichier de poids
      </Link>
    </div>
  )
}

function Attestations({ list }: { list: AttestationRecord[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900">Attestations ({list.length})</h2>
      {list.length === 0 ? (
        <p className="text-sm text-slate-600">
          Aucun auditeur n'a encore attesté ce modèle. Seuls les comptes ayant le rôle auditeur peuvent le faire.
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((a, index) => (
            <li key={`${a.auditor}-${index}`}>
              <DetailList>
                <Row label="Auditeur">
                  <AddressLink address={a.auditor} />
                </Row>
                <Row label="Date">{formatDate(a.attestedAt)}</Row>
                <Row label="Rapport">
                  <a href={a.reportURI} target="_blank" rel="noreferrer" className={`break-all ${linkClass}`}>
                    {a.reportURI}
                  </a>
                </Row>
                <Row label="Empreinte du rapport">
                  <HashDisplay value={a.reportHash} />
                </Row>
              </DetailList>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
