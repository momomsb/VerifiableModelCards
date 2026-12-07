import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useFileLookup } from '../../hooks/useFileLookup.ts'
import type { DatasetChoice } from '../../hooks/usePublishWizard.ts'
import { formatDate, shortenAddress } from '../../lib/format.ts'
import { isBytes32Hex, sha256Text, type Bytes32Hex } from '../../lib/hash.ts'
import { errorText, sameText, text, useI18n, type Localized } from '../../lib/i18n.ts'
import {
  NO_ID,
  cardFileName,
  inconsistentRegistry,
  type ApiService,
  type DatasetRecord,
  type RegistryService,
} from '../../services/index.ts'
import { Alert } from '../Alert.tsx'
import { FileDropzone } from '../FileDropzone.tsx'
import { HashDisplay } from '../HashDisplay.tsx'
import { DetailList, Row } from '../RecordDetails.tsx'
import { inputClass, linkClass, panelClass, secondaryButton, sectionTitle } from '../styles.ts'
import { CardDownload } from './CardDownload.tsx'
import { CardForm, type FieldGroup } from './CardForm.tsx'
import { FileLookupStatus } from './FileLookupStatus.tsx'
import { StepSummary } from './StepSummary.tsx'

interface DatasetStepProps {
  registry: RegistryService
  api: ApiService
  dataset: DatasetChoice | null
  onChange: (dataset: DatasetChoice | null) => void
}

/** Étape 1 : réutiliser un dataset enregistré ou préparer la card d'un nouveau dataset. */
export function DatasetStep({ registry, api, dataset, onChange }: DatasetStepProps) {
  if (dataset) return <DatasetSummary dataset={dataset} onEdit={() => onChange(null)} />
  return <DatasetPicker registry={registry} api={api} onChosen={onChange} />
}

/** Dataset enregistré ayant ce hash, ou null. */
async function findDataset(registry: RegistryService, dataHash: Bytes32Hex): Promise<DatasetRecord | null> {
  const id = await registry.datasetIdByHash(dataHash)
  if (id === NO_ID) return null
  const record = await registry.getDataset(id)
  if (!record) throw inconsistentRegistry('dataset', id)
  return record
}

function DatasetPicker({
  registry,
  api,
  onChosen,
}: {
  registry: RegistryService
  api: ApiService
  onChosen: (dataset: DatasetChoice) => void
}) {
  const { t } = useI18n()
  const lookup = useFileLookup((hash) => findDataset(registry, hash))
  const busy = lookup.state.status === 'hashing' || lookup.state.status === 'lookup'

  async function onFile(file: File) {
    const done = await lookup.run(file)
    if (done?.result) onChosen({ kind: 'existing', record: done.result })
  }

  const notFound = lookup.state.status === 'done' && lookup.state.result === null ? lookup.state : null

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-lg text-muted">
        {t(
          "Déposez le fichier de données d'entraînement (CSV, archive…). S'il est déjà enregistré, il sera réutilisé ; sinon vous remplirez sa dataset card.",
          'Drop the training data file (CSV, archive…). If it is already registered, it will be reused; otherwise you will fill in its dataset card.',
        )}
      </p>
      <FileDropzone
        onFile={(file) => void onFile(file)}
        disabled={busy}
        title={t('Déposez le fichier du dataset ici', 'Drop the dataset file here')}
        hint={t(
          'ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée.',
          'or click to choose it. The file stays on your computer: only its SHA-256 fingerprint is computed.',
        )}
      />
      <FileLookupStatus state={lookup.state} />

      {notFound ? (
        <NewDatasetForm
          api={api}
          fileName={notFound.fileName}
          dataHash={notFound.hash}
          onGenerated={onChosen}
        />
      ) : (
        <ExistingByHash registry={registry} disabled={busy} onFound={(record) => onChosen({ kind: 'existing', record })} />
      )}
    </div>
  )
}

/** Recherche d'un dataset déjà enregistré par son hash, sans avoir le fichier. */
function ExistingByHash({
  registry,
  disabled,
  onFound,
}: {
  registry: RegistryService
  disabled: boolean
  onFound: (record: DatasetRecord) => void
}) {
  const { t } = useI18n()
  const [value, setValue] = useState('')
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState<Localized | null>(null)

  async function search(event: FormEvent) {
    event.preventDefault()
    const hash = value.trim().toLowerCase()
    if (!isBytes32Hex(hash)) {
      setMessage(
        text(
          'Hash invalide : "0x" suivi de 64 caractères hexadécimaux.',
          'Invalid hash: expected "0x" followed by 64 hexadecimal characters.',
        ),
      )
      return
    }
    setSearching(true)
    setMessage(null)
    try {
      const record = await findDataset(registry, hash)
      if (record) {
        onFound(record)
      } else {
        setMessage(
          text(
            "Aucun dataset enregistré avec ce hash. Déposez le fichier pour l'enregistrer.",
            'No dataset is registered with this hash. Drop the file to register it.',
          ),
        )
      }
    } catch (error) {
      setMessage(errorText(error))
    } finally {
      setSearching(false)
    }
  }

  return (
    <form onSubmit={search} className={`space-y-3 p-5 ${panelClass}`}>
      <label htmlFor="dataset-hash" className="block font-semibold text-ink">
        {t(
          'Ou réutilisez un dataset déjà enregistré à partir de son hash',
          'Or reuse a registered dataset by entering its hash',
        )}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="dataset-hash"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0x…"
          spellCheck={false}
          className={`font-mono ${inputClass}`}
        />
        <button type="submit" disabled={disabled || searching} className={secondaryButton}>
          {searching ? t('Recherche…', 'Searching…') : t('Rechercher', 'Search')}
        </button>
      </div>
      {message && (
        <Alert tone="bad" role="alert">
          {t(message)}
        </Alert>
      )}
    </form>
  )
}

type DatasetField = 'name' | 'source' | 'collectionMethod' | 'size' | 'license' | 'preprocessing'

/** Champs de la dataset card (backend/schemas/dataset_card.schema.json). */
const DATASET_GROUPS: FieldGroup<DatasetField>[] = [
  {
    title: text('Identité', 'Identity'),
    fields: [
      {
        name: 'name',
        label: text('Nom du dataset', 'Dataset name'),
        required: true,
        placeholder: text('iris-dataset (sans espace)', 'iris-dataset (no spaces)'),
      },
      { name: 'license', label: text('Licence', 'License'), required: true, placeholder: sameText('CC-BY-4.0') },
    ],
  },
  {
    title: text('Origine et contenu', 'Origin and content'),
    fields: [
      {
        name: 'source',
        label: sameText('Source'),
        required: true,
        placeholder: text('URL ou organisme d’origine', 'URL or organization of origin'),
      },
      {
        name: 'size',
        label: text('Taille', 'Size'),
        required: true,
        placeholder: text('150 lignes, 5 colonnes', '150 rows, 5 columns'),
      },
      {
        name: 'collectionMethod',
        label: text('Méthode de collecte', 'Collection method'),
        required: true,
        multiline: true,
      },
      {
        name: 'preprocessing',
        label: text('Prétraitements', 'Preprocessing'),
        multiline: true,
        placeholder: text('Normalisation, suppression des doublons…', 'Normalization, duplicate removal…'),
      },
    ],
  },
]

const EMPTY_DATASET: Record<DatasetField, string> = {
  name: '',
  source: '',
  collectionMethod: '',
  size: '',
  license: '',
  preprocessing: '',
}

function NewDatasetForm({
  api,
  fileName,
  dataHash,
  onGenerated,
}: {
  api: ApiService
  fileName: string
  dataHash: Bytes32Hex
  onGenerated: (dataset: DatasetChoice) => void
}) {
  const { t } = useI18n()
  const [values, setValues] = useState<Record<DatasetField, string>>(EMPTY_DATASET)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function generate() {
    setSubmitting(true)
    setError(null)
    try {
      const generated = await api.generateDatasetCard({ ...values, dataHash })
      const cardHash = await sha256Text(generated.json)
      onGenerated({ kind: 'new', fileName, dataHash, draft: { ...generated, cardHash } })
    } catch (e) {
      setError(e)
      setSubmitting(false)
    }
  }

  return (
    <section className={`space-y-6 p-6 ${panelClass}`}>
      <div>
        <h3 className={sectionTitle}>{t('Nouveau dataset', 'New dataset')}</h3>
        <p className="mt-1 text-muted">
          {t(
            `${fileName} n'est pas encore enregistré. Décrivez-le pour générer sa dataset card.`,
            `${fileName} is not registered yet. Describe it to generate its dataset card.`,
          )}
        </p>
      </div>
      <CardForm
        groups={DATASET_GROUPS}
        values={values}
        onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
        onSubmit={() => void generate()}
        submitting={submitting}
        submitLabel={t('Générer la dataset card', 'Generate the dataset card')}
        error={error}
      >
        <DetailList>
          <Row label="data_sha256">
            <HashDisplay value={dataHash} />
          </Row>
        </DetailList>
      </CardForm>
    </section>
  )
}

function DatasetSummary({ dataset, onEdit }: { dataset: DatasetChoice; onEdit: () => void }) {
  const { lang, t } = useI18n()
  const editLabel = t('Changer de dataset', 'Change dataset')
  if (dataset.kind === 'existing') {
    const { record } = dataset
    return (
      <StepSummary
        title={t(`Dataset déjà enregistré : n° ${record.id}`, `Dataset already registered: #${record.id}`)}
        editLabel={editLabel}
        onEdit={onEdit}
      >
        <DetailList>
          <Row label={t('Nom', 'Name')}>
            <Link to={`/datasets/${record.id}`} className={linkClass}>
              {record.name}
            </Link>
          </Row>
          <Row label={t('Créateur', 'Creator')}>
            {shortenAddress(record.creator)}
          </Row>
          <Row label={t('Enregistré le', 'Registered on')}>{formatDate(record.registeredAt, lang)}</Row>
          <Row label="data_sha256">
            <HashDisplay value={record.dataHash} />
          </Row>
        </DetailList>
        <p className="text-muted">
          {t(
            'Ce dataset sera lié au modèle sans nouvelle transaction : sa card existante est conservée.',
            'This dataset will be linked to the model without a new transaction: its existing card is kept.',
          )}
        </p>
      </StepSummary>
    )
  }

  const { card } = dataset.draft
  return (
    <StepSummary
      title={t(`Nouveau dataset : ${card.name}`, `New dataset: ${card.name}`)}
      editLabel={editLabel}
      onEdit={onEdit}
    >
      <DetailList>
        <Row label={t('Fichier', 'File')}>{dataset.fileName}</Row>
        <Row label="data_sha256">
          <HashDisplay value={dataset.dataHash} />
        </Row>
      </DetailList>
      <CardDownload fileName={cardFileName('dataset', card.name)} draft={dataset.draft} />
    </StepSummary>
  )
}
