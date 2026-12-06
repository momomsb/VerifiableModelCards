import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useFileLookup } from '../../hooks/useFileLookup.ts'
import type { DatasetChoice } from '../../hooks/usePublishWizard.ts'
import { formatDate, shortenAddress } from '../../lib/format.ts'
import { isBytes32Hex, sha256Text, type Bytes32Hex } from '../../lib/hash.ts'
import {
  NO_ID,
  RegistryError,
  cardFileName,
  errorMessage,
  type ApiService,
  type DatasetRecord,
  type RegistryService,
} from '../../services/index.ts'
import { FileDropzone } from '../FileDropzone.tsx'
import { HashDisplay } from '../HashDisplay.tsx'
import { linkClass, secondaryButton } from '../styles.ts'
import { CardDownload } from './CardDownload.tsx'
import { CardForm, type FieldDef } from './CardForm.tsx'
import { FileLookupStatus } from './FileLookupStatus.tsx'
import { DetailRow, StepSummary } from './StepSummary.tsx'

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
  if (!record) throw new RegistryError('RPC_ERROR', `Le registre indique le dataset n° ${id} mais ne renvoie pas ses détails.`)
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
  const lookup = useFileLookup((hash) => findDataset(registry, hash))
  const busy = lookup.state.status === 'hashing' || lookup.state.status === 'lookup'

  async function onFile(file: File) {
    const done = await lookup.run(file)
    if (done?.result) onChosen({ kind: 'existing', record: done.result })
  }

  const notFound = lookup.state.status === 'done' && lookup.state.result === null ? lookup.state : null

  return (
    <div className="space-y-6">
      <p className="text-slate-600">
        Déposez le fichier de données d'entraînement (CSV, archive…). S'il est déjà enregistré, il sera réutilisé ;
        sinon vous remplirez sa dataset card.
      </p>
      <FileDropzone
        onFile={(file) => void onFile(file)}
        disabled={busy}
        title="Déposez le fichier du dataset ici"
        hint="ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée."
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
  const [value, setValue] = useState('')
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function search(event: FormEvent) {
    event.preventDefault()
    const hash = value.trim().toLowerCase()
    if (!isBytes32Hex(hash)) {
      setMessage('Hash invalide : "0x" suivi de 64 caractères hexadécimaux.')
      return
    }
    setSearching(true)
    setMessage(null)
    try {
      const record = await findDataset(registry, hash)
      if (record) onFound(record)
      else setMessage("Aucun dataset enregistré avec ce hash. Déposez le fichier pour l'enregistrer.")
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setSearching(false)
    }
  }

  return (
    <form onSubmit={search} className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
      <label htmlFor="dataset-hash" className="block text-sm font-medium text-slate-700">
        Ou réutilisez un dataset déjà enregistré à partir de son hash
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="dataset-hash"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0x…"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
        />
        <button type="submit" disabled={disabled || searching} className={secondaryButton}>
          {searching ? 'Recherche…' : 'Rechercher'}
        </button>
      </div>
      {message && (
        <p role="alert" className="text-sm text-red-700">
          {message}
        </p>
      )}
    </form>
  )
}

type DatasetField = 'name' | 'source' | 'collectionMethod' | 'size' | 'license' | 'preprocessing'

/** Champs de la dataset card (backend/schemas/dataset_card.schema.json). */
const DATASET_FIELDS: FieldDef<DatasetField>[] = [
  { name: 'name', label: 'Nom du dataset', required: true, placeholder: 'iris-dataset (sans espace)' },
  { name: 'source', label: 'Source', required: true, placeholder: 'URL ou organisme d’origine' },
  { name: 'collectionMethod', label: 'Méthode de collecte', required: true, multiline: true },
  { name: 'size', label: 'Taille', required: true, placeholder: '150 lignes, 5 colonnes' },
  { name: 'license', label: 'Licence', required: true, placeholder: 'CC-BY-4.0' },
  { name: 'preprocessing', label: 'Prétraitements', multiline: true, placeholder: 'Normalisation, suppression des doublons…' },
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
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Nouveau dataset</h2>
        <p className="text-sm text-slate-600">
          {fileName} n'est pas encore enregistré. Décrivez-le pour générer sa dataset card.
        </p>
      </div>
      <CardForm
        fields={DATASET_FIELDS}
        values={values}
        onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
        onSubmit={() => void generate()}
        submitting={submitting}
        submitLabel="Générer la dataset card"
        error={error}
      >
        <dl>
          <DetailRow label="data_sha256">
            <HashDisplay value={dataHash} />
          </DetailRow>
        </dl>
      </CardForm>
    </section>
  )
}

function DatasetSummary({ dataset, onEdit }: { dataset: DatasetChoice; onEdit: () => void }) {
  if (dataset.kind === 'existing') {
    const { record } = dataset
    return (
      <StepSummary title={`Dataset déjà enregistré : n° ${record.id}`} editLabel="Changer de dataset" onEdit={onEdit}>
        <dl className="space-y-2">
          <DetailRow label="Nom">
            <Link to={`/datasets/${record.id}`} className={linkClass}>
              {record.name}
            </Link>
          </DetailRow>
          <DetailRow label="Créateur">
            <span className="font-mono">{shortenAddress(record.creator)}</span>
          </DetailRow>
          <DetailRow label="Enregistré le">{formatDate(record.registeredAt)}</DetailRow>
          <DetailRow label="data_sha256">
            <HashDisplay value={record.dataHash} />
          </DetailRow>
        </dl>
        <p className="text-sm text-slate-600">
          Ce dataset sera lié au modèle sans nouvelle transaction : sa card existante est conservée.
        </p>
      </StepSummary>
    )
  }

  const { card } = dataset.draft
  return (
    <StepSummary title={`Nouveau dataset : ${card.name}`} editLabel="Changer de dataset" onEdit={onEdit}>
      <dl className="space-y-2">
        <DetailRow label="Fichier">{dataset.fileName}</DetailRow>
        <DetailRow label="data_sha256">
          <HashDisplay value={dataset.dataHash} />
        </DetailRow>
      </dl>
      <CardDownload fileName={cardFileName('dataset', card.name)} draft={dataset.draft} />
    </StepSummary>
  )
}
