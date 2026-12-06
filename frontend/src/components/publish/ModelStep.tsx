import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFileLookup } from '../../hooks/useFileLookup.ts'
import type { DatasetChoice, ModelDraft } from '../../hooks/usePublishWizard.ts'
import { sha256Text, type Bytes32Hex } from '../../lib/hash.ts'
import { METRICS_EXAMPLE, parseMetrics } from '../../lib/metrics.ts'
import {
  ApiError,
  NO_ID,
  cardFileName,
  type ApiService,
  type ModelCardInput,
  type RegistryService,
} from '../../services/index.ts'
import { Alert } from '../Alert.tsx'
import { FileDropzone } from '../FileDropzone.tsx'
import { HashDisplay } from '../HashDisplay.tsx'
import { DetailList, Row } from '../RecordDetails.tsx'
import { linkClass, panelClass, sectionTitle } from '../styles.ts'
import { CardDownload } from './CardDownload.tsx'
import { CardForm, type FieldGroup } from './CardForm.tsx'
import { FileLookupStatus } from './FileLookupStatus.tsx'
import { StepSummary } from './StepSummary.tsx'

interface ModelStepProps {
  registry: RegistryService
  api: ApiService
  dataset: DatasetChoice
  model: ModelDraft | null
  onChange: (model: ModelDraft | null) => void
}

/** Étape 2 : hash des poids et model card pré-remplie avec les hash et le dataset. */
export function ModelStep({ registry, api, dataset, model, onChange }: ModelStepProps) {
  if (model) {
    const { card } = model.draft
    return (
      <StepSummary title={`Modèle : ${card.name} ${card.version}`} editLabel="Modifier le modèle" onEdit={() => onChange(null)}>
        <DetailList>
          <Row label="Fichier">{model.fileName}</Row>
          <Row label="weights_sha256">
            <HashDisplay value={model.weightsHash} />
          </Row>
        </DetailList>
        <CardDownload fileName={cardFileName('model', card.name, card.version)} draft={model.draft} />
      </StepSummary>
    )
  }
  return <ModelPicker registry={registry} api={api} dataset={dataset} onReady={onChange} />
}

function ModelPicker({
  registry,
  api,
  dataset,
  onReady,
}: {
  registry: RegistryService
  api: ApiService
  dataset: DatasetChoice
  onReady: (model: ModelDraft) => void
}) {
  const lookup = useFileLookup((hash) => registry.verifyModel(hash))
  const { state } = lookup
  const busy = state.status === 'hashing' || state.status === 'lookup'

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-lg text-muted">Déposez le fichier de poids du modèle (.pkl, .pt, .onnx, .safetensors…).</p>
      <FileDropzone
        onFile={(file) => void lookup.run(file)}
        disabled={busy}
        title="Déposez le fichier de poids ici"
        hint="ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée."
      />
      <FileLookupStatus state={state} />

      {state.status === 'done' && state.result !== NO_ID && (
        <Alert tone="warn" role="alert" title={`Ce fichier de poids est déjà enregistré (modèle n° ${state.result}).`}>
          Un même fichier ne peut être publié qu'une fois.{' '}
          <Link to={`/models/${state.result}`} className={linkClass}>
            Voir la fiche du modèle
          </Link>
        </Alert>
      )}

      {state.status === 'done' && state.result === NO_ID && (
        <ModelForm api={api} dataset={dataset} fileName={state.fileName} weightsHash={state.hash} onGenerated={onReady} />
      )}
    </div>
  )
}

type ModelField =
  | 'name'
  | 'version'
  | 'modelType'
  | 'framework'
  | 'weightsFile'
  | 'intendedUse'
  | 'outOfScopeUse'
  | 'metrics'
  | 'limitations'
  | 'license'

/** Champs de la model card (backend/schemas/model_card.schema.json). */
const MODEL_GROUPS: FieldGroup<ModelField>[] = [
  {
    title: 'Identité',
    fields: [
      { name: 'name', label: 'Nom du modèle', required: true, placeholder: 'iris-classifier (sans espace)' },
      { name: 'version', label: 'Version', required: true, placeholder: '1.0.0' },
      { name: 'license', label: 'Licence', required: true, placeholder: 'MIT' },
    ],
  },
  {
    title: 'Technique',
    fields: [
      { name: 'modelType', label: 'Type de modèle', required: true, placeholder: 'RandomForestClassifier' },
      { name: 'framework', label: 'Framework', required: true, placeholder: 'scikit-learn' },
      { name: 'weightsFile', label: 'Fichier de poids', required: true },
      { name: 'metrics', label: 'Métriques (une par ligne)', required: true, multiline: true, placeholder: METRICS_EXAMPLE },
    ],
  },
  {
    title: 'Usage et limites',
    fields: [
      { name: 'intendedUse', label: 'Usage prévu', required: true, multiline: true },
      { name: 'outOfScopeUse', label: 'Usages déconseillés', multiline: true },
      { name: 'limitations', label: 'Limites connues', multiline: true },
    ],
  },
]

function ModelForm({
  api,
  dataset,
  fileName,
  weightsHash,
  onGenerated,
}: {
  api: ApiService
  dataset: DatasetChoice
  fileName: string
  weightsHash: Bytes32Hex
  onGenerated: (model: ModelDraft) => void
}) {
  const [values, setValues] = useState<Record<ModelField, string>>({
    name: '',
    version: '',
    modelType: '',
    framework: '',
    weightsFile: fileName, // pré-rempli avec le nom du fichier déposé
    intendedUse: '',
    outOfScopeUse: '',
    metrics: '',
    limitations: '',
    license: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<unknown>(null)

  // Pré-remplis : un nouveau dataset n'a pas encore d'ID (attribué à l'étape 4).
  const datasetId = dataset.kind === 'existing' ? dataset.record.id : undefined
  const datasetHash = dataset.kind === 'existing' ? dataset.record.dataHash : dataset.dataHash

  async function generate() {
    const parsed = parseMetrics(values.metrics)
    if (!parsed.ok) {
      setError(new ApiError('VALIDATION_ERROR', parsed.error, { issues: [{ field: 'metrics', message: parsed.error }] }))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const input: ModelCardInput = { ...values, metrics: parsed.metrics, weightsHash, datasetId, datasetHash }
      const generated = await api.generateModelCard(input)
      const cardHash = await sha256Text(generated.json)
      onGenerated({ fileName, weightsHash, draft: { ...generated, cardHash } })
    } catch (e) {
      setError(e)
      setSubmitting(false)
    }
  }

  return (
    <section className={`space-y-6 p-6 ${panelClass}`}>
      <div>
        <h3 className={sectionTitle}>Model card</h3>
        <p className="mt-1 text-muted">{fileName} n'est pas encore enregistré. Décrivez le modèle.</p>
      </div>
      <CardForm
        groups={MODEL_GROUPS}
        values={values}
        onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
        onSubmit={() => void generate()}
        submitting={submitting}
        submitLabel="Générer la model card"
        error={error}
      >
        <DetailList>
          <Row label="weights_sha256">
            <HashDisplay value={weightsHash} />
          </Row>
          <Row label="dataset_id">
            {datasetId !== undefined ? (
              `n° ${datasetId}`
            ) : (
              <span className="text-muted">
                absent de la card : le dataset sera enregistré juste avant le modèle et lié on-chain par son ID.
              </span>
            )}
          </Row>
          <Row label="dataset_sha256">
            <HashDisplay value={datasetHash} />
          </Row>
        </DetailList>
      </CardForm>
    </section>
  )
}
