import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFileLookup } from '../../hooks/useFileLookup.ts'
import type { DatasetChoice, ModelDraft } from '../../hooks/usePublishWizard.ts'
import { sha256Text, type Bytes32Hex } from '../../lib/hash.ts'
import { sameText, text, useI18n } from '../../lib/i18n.ts'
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
  const { t } = useI18n()
  if (model) {
    const { card } = model.draft
    return (
      <StepSummary
        title={t(`Modèle : ${card.name} ${card.version}`, `Model: ${card.name} ${card.version}`)}
        editLabel={t('Modifier le modèle', 'Edit the model')}
        onEdit={() => onChange(null)}
      >
        <DetailList>
          <Row label={t('Fichier', 'File')}>{model.fileName}</Row>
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
  const { t } = useI18n()
  const lookup = useFileLookup((hash) => registry.verifyModel(hash))
  const { state } = lookup
  const busy = state.status === 'hashing' || state.status === 'lookup'

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-lg text-muted">
        {t(
          'Déposez le fichier de poids du modèle (.pkl, .pt, .onnx, .safetensors…).',
          'Drop the weights file of the model (.pkl, .pt, .onnx, .safetensors…).',
        )}
      </p>
      <FileDropzone
        onFile={(file) => void lookup.run(file)}
        disabled={busy}
        title={t('Déposez le fichier de poids ici', 'Drop the weights file here')}
        hint={t(
          'ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée.',
          'or click to choose it. The file stays on your computer: only its SHA-256 fingerprint is computed.',
        )}
      />
      <FileLookupStatus state={state} />

      {state.status === 'done' && state.result !== NO_ID && (
        <Alert
          tone="warn"
          role="alert"
          title={t(
            `Ce fichier de poids est déjà enregistré (modèle n° ${state.result}).`,
            `This weights file is already registered (model #${state.result}).`,
          )}
        >
          {t("Un même fichier ne peut être publié qu'une fois.", 'The same file can only be published once.')}{' '}
          <Link to={`/models/${state.result}`} className={linkClass}>
            {t('Voir la fiche du modèle', 'View the model page')}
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
    title: text('Identité', 'Identity'),
    fields: [
      {
        name: 'name',
        label: text('Nom du modèle', 'Model name'),
        required: true,
        placeholder: text('iris-classifier (sans espace)', 'iris-classifier (no spaces)'),
      },
      { name: 'version', label: sameText('Version'), required: true, placeholder: sameText('1.0.0') },
      { name: 'license', label: text('Licence', 'License'), required: true, placeholder: sameText('MIT') },
    ],
  },
  {
    title: text('Technique', 'Technical details'),
    fields: [
      {
        name: 'modelType',
        label: text('Type de modèle', 'Model type'),
        required: true,
        placeholder: sameText('RandomForestClassifier'),
      },
      { name: 'framework', label: sameText('Framework'), required: true, placeholder: sameText('scikit-learn') },
      { name: 'weightsFile', label: text('Fichier de poids', 'Weights file'), required: true },
      {
        name: 'metrics',
        label: text('Métriques (une par ligne)', 'Metrics (one per line)'),
        required: true,
        multiline: true,
        placeholder: sameText(METRICS_EXAMPLE),
      },
    ],
  },
  {
    title: text('Usage et limites', 'Use and limitations'),
    fields: [
      { name: 'intendedUse', label: text('Usage prévu', 'Intended use'), required: true, multiline: true },
      { name: 'outOfScopeUse', label: text('Usages déconseillés', 'Out-of-scope uses'), multiline: true },
      { name: 'limitations', label: text('Limites connues', 'Known limitations'), multiline: true },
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
  const { t } = useI18n()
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
        <p className="mt-1 text-muted">
          {t(
            `${fileName} n'est pas encore enregistré. Décrivez le modèle.`,
            `${fileName} is not registered yet. Describe the model.`,
          )}
        </p>
      </div>
      <CardForm
        groups={MODEL_GROUPS}
        values={values}
        onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
        onSubmit={() => void generate()}
        submitting={submitting}
        submitLabel={t('Générer la model card', 'Generate the model card')}
        error={error}
      >
        <DetailList>
          <Row label="weights_sha256">
            <HashDisplay value={weightsHash} />
          </Row>
          <Row label="dataset_id">
            {datasetId !== undefined ? (
              t(`n° ${datasetId}`, `#${datasetId}`)
            ) : (
              <span className="text-muted">
                {t(
                  'absent de la card : le dataset sera enregistré juste avant le modèle et lié on-chain par son ID.',
                  'not in the card: the dataset will be registered just before the model and linked on-chain by its ID.',
                )}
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
