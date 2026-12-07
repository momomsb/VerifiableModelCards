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
import { useI18n } from '../lib/i18n.ts'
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
  if (id === null) return <InvalidId kind="model" />
  // `key` : un composant neuf par ID, pour repartir d'un état propre en changeant de modèle.
  return <ModelDetailContent key={id.toString()} id={id} />
}

function ModelDetailContent({ id }: { id: bigint }) {
  const { t } = useI18n()
  const title = t(`Modèle n° ${id}`, `Model #${id}`)
  const { state, reload } = useAsync(
    () => loadModelDetails(id, { registry: getRegistry(), api: getApi() }),
    id.toString(),
  )

  if (state.status === 'loading') return <Loading title={title} />
  if (state.status === 'error') return <LoadError title={title} message={state.message} onRetry={reload} />
  if (state.data === null) return <NotRegistered title={title} kind="model" />
  return <ModelView details={state.data} onDeprecated={reload} />
}

function ModelView({ details, onDeprecated }: { details: ModelDetails; onDeprecated: () => void }) {
  const { lang, t } = useI18n()
  const { model, dataset, parent, attestations, card } = details

  return (
    <div className="space-y-10">
      <RecordHeader
        title={`${model.name} ${model.version}`}
        subtitle={t(`Modèle n° ${model.id} enregistré sur Sepolia.`, `Model #${model.id}, registered on Sepolia.`)}
        hash={model.weightsHash}
        warnings={getWarnings(card, model)}
      >
        <Fact label={t('Statut', 'Status')}>
          <ModelStatusBadge deprecated={model.deprecated} />
        </Fact>
        <Fact label={t('Créateur', 'Creator')}>
          <AddressLink address={model.creator} />
        </Fact>
        <Fact label={t("Date d'enregistrement", 'Registration date')}>{formatDate(model.registeredAt, lang)}</Fact>
      </RecordHeader>

      <Lineage model={model} dataset={dataset} parent={parent} />

      <Attestations list={attestations} />

      <section className="space-y-4">
        <h2 className={sectionTitle}>{t("Détails de l'enregistrement", 'Registration details')}</h2>
        <DetailList>
          <Row label="Model card">
            <CardRow card={card} uri={model.cardURI} />
          </Row>
          <Row label="Transaction">
            <TxLink txHash={model.registrationTx} />
          </Row>
          <Row label={t('Empreinte des poids', 'Weights fingerprint')}>
            <HashDisplay value={model.weightsHash} />
          </Row>
          <Row label={t('Empreinte de la card', 'Card fingerprint')}>
            <HashDisplay value={model.cardHash} />
          </Row>
        </DetailList>
      </section>

      <DeprecatePanel registry={getRegistry()} model={model} onDeprecated={onDeprecated} />

      <Link to="/verify" className={primaryButton}>
        {t('Vérifier un fichier de poids', 'Verify a weights file')}
      </Link>
    </div>
  )
}

function Attestations({ list }: { list: AttestationRecord[] }) {
  const { lang, t } = useI18n()
  return (
    <section className="space-y-4">
      <h2 className={sectionTitle}>Attestations ({list.length})</h2>
      {list.length === 0 ? (
        <p className="text-muted">
          {t(
            "Aucun auditeur n'a encore attesté ce modèle. Seuls les comptes ayant le rôle auditeur peuvent le faire.",
            'No auditor has attested this model yet. Only accounts with the auditor role can do so.',
          )}
        </p>
      ) : (
        <ul className="space-y-4">
          {list.map((a, index) => (
            <li key={`${a.auditor}-${index}`} className={`flex gap-5 p-6 ${panelClass}`}>
              <BadgeCheck className="hidden size-12 shrink-0 text-brand sm:block" strokeWidth={1.5} />
              <div className="min-w-0 flex-1 space-y-5">
                <FactList>
                  <Fact label={t('Auditeur', 'Auditor')}>
                    <AddressLink address={a.auditor} />
                  </Fact>
                  <Fact label="Date">{formatDate(a.attestedAt, lang)}</Fact>
                </FactList>
                <DetailList>
                  <Row label={t('Rapport', 'Report')}>
                    <ExternalAnchor href={a.reportURI}>{a.reportURI}</ExternalAnchor>
                  </Row>
                  <Row label={t('Empreinte du rapport', 'Report fingerprint')}>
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
