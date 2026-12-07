import { Circle, CircleCheck, LoaderCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Alert } from '../components/Alert.tsx'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ProgressBar } from '../components/ProgressBar.tsx'
import { Seal } from '../components/Seal.tsx'
import { panelClass, primaryButton } from '../components/styles.ts'
import { VerificationReport } from '../components/VerificationReport.tsx'
import { useVerification, type VerificationState } from '../hooks/useVerification.ts'
import { useI18n } from '../lib/i18n.ts'
import { getDemoFiles, type DemoFile } from '../services/index.ts'

export function Verify() {
  const { t } = useI18n()
  const { state, verify, reset } = useVerification()
  const [demoFiles] = useState(getDemoFiles)
  const busy = state.status === 'running'
  const start = (file: File) => void verify(file)

  // Résultat : pas de texte d'introduction, pour que le verdict occupe l'écran.
  if (state.status === 'done') {
    return (
      <div className="relative">
        <PageHeader title={t('Vérifier un fichier', 'Verify a file')} />
        <VerificationReport result={state.result} />
        {/* Sous le rapport sur téléphone, en haut à droite ailleurs : pas besoin de défiler. */}
        <div className="mt-8 sm:absolute sm:top-0 sm:right-0 sm:mt-0">
          <button type="button" onClick={reset} className={primaryButton}>
            {t('Vérifier un autre fichier', 'Verify another file')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader title={t('Vérifier un fichier', 'Verify a file')}>
        <p>
          {t(
            "Déposez un fichier de poids ou un fichier de données pour savoir s'il correspond à un modèle ou à un dataset publié. MetaMask n'est pas nécessaire.",
            'Drop a weights file or a data file to find out whether it matches a published model or dataset. MetaMask is not required.',
          )}
        </p>
      </PageHeader>

      <div className="space-y-8">
        <FileDropzone
          onFile={start}
          disabled={busy}
          title={t('Déposez le fichier du modèle ou du dataset ici', 'Drop the model or dataset file here')}
          hint={t(
            'ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée, dans votre navigateur.',
            'or click to choose it. The file stays on your computer: only its SHA-256 fingerprint is computed, in your browser.',
          )}
        />
        {state.status === 'running' && <Progress state={state} />}
        {state.status === 'error' && (
          <Alert
            tone="bad"
            role="alert"
            title={t(`La vérification de ${state.fileName} a échoué`, `Verification of ${state.fileName} failed`)}
          >
            {t(state.message)}
          </Alert>
        )}
        {demoFiles.length > 0 && !busy && <DemoFiles files={demoFiles} onPick={start} />}
      </div>
    </>
  )
}

const STEP_NUMBER = { hashing: 1, lookup: 2, details: 3 }

/** Les trois étapes de la vérification ; le sceau se trace pendant le calcul de l'empreinte. */
function Progress({ state }: { state: Extract<VerificationState, { status: 'running' }> }) {
  const { t } = useI18n()
  const { step, fileName } = state
  const current = STEP_NUMBER[step.step]
  const progress = step.step === 'hashing' ? step.progress : 1

  return (
    <div role="status" className={`flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:gap-10 ${panelClass}`}>
      <Seal progress={progress} className="size-28 text-brand sm:size-36" />
      <ol className="min-w-0 flex-1 space-y-4">
        <ProgressStep number={1} current={current}>
          <ProgressBar
            value={progress}
            label={t(`Calcul de l'empreinte de ${fileName}`, `Computing the fingerprint of ${fileName}`)}
          />
        </ProgressStep>
        <ProgressStep number={2} current={current}>
          {t('Recherche dans le registre', 'Searching the registry')}
        </ProgressStep>
        <ProgressStep number={3} current={current}>
          {t('Vérification de la fiche et de sa card', 'Checking the record and its card')}
        </ProgressStep>
      </ol>
    </div>
  )
}

function ProgressStep({ number, current, children }: { number: number; current: number; children: ReactNode }) {
  const active = number === current
  const Icon = active ? LoaderCircle : number < current ? CircleCheck : Circle
  return (
    <li className={`flex gap-3 ${active ? 'font-semibold text-ink' : 'text-muted'}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 text-brand ${active ? 'animate-spin' : ''}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}

function DemoFiles({ files, onPick }: { files: DemoFile[]; onPick: (file: File) => void }) {
  const { t } = useI18n()
  return (
    <section>
      <h2 className="text-lg font-semibold text-ink">{t('Mode démonstration', 'Demonstration mode')}</h2>
      <p className="text-muted">
        {t('Essayez avec un fichier fictif du registre simulé :', 'Try a sample file from the simulated registry:')}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {files.map(({ label, description, file }) => (
          <button
            key={label.fr}
            type="button"
            onClick={() => onPick(file)}
            className={`px-4 py-3 text-left transition-colors hover:border-brand hover:bg-brand-soft ${panelClass}`}
          >
            <span className="block font-semibold text-ink">{t(label)}</span>
            <span className="block text-sm text-muted">{t(description)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
