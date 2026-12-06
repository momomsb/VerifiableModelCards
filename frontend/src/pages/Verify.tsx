import { useState } from 'react'
import { FileDropzone } from '../components/FileDropzone.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ProgressBar } from '../components/ProgressBar.tsx'
import { VerificationReport } from '../components/VerificationReport.tsx'
import { useVerification, type VerificationState } from '../hooks/useVerification.ts'
import { getDemoFiles, type DemoFile } from '../services/index.ts'

export function Verify() {
  const { state, verify, reset } = useVerification()
  const [demoFiles] = useState(getDemoFiles)
  const busy = state.status === 'running'
  const start = (file: File) => void verify(file)

  return (
    <>
      <PageHeader title="Vérifier un fichier">
        <p>
          Déposez un fichier de poids ou un fichier de données pour savoir s'il correspond à un modèle ou à un
          dataset publié. MetaMask n'est pas nécessaire.
        </p>
      </PageHeader>

      {state.status === 'done' ? (
        <div className="space-y-6">
          <VerificationReport result={state.result} />
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            Vérifier un autre fichier
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <FileDropzone
            onFile={start}
            disabled={busy}
            title="Déposez le fichier du modèle ou du dataset ici"
            hint="ou cliquez pour le choisir. Le fichier reste sur votre ordinateur : seule son empreinte SHA-256 est calculée, dans votre navigateur."
          />
          {state.status === 'running' && <Progress state={state} />}
          {state.status === 'error' && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
              <p className="font-semibold">La vérification de {state.fileName} a échoué</p>
              <p className="mt-1 text-sm">{state.message}</p>
            </div>
          )}
          {demoFiles.length > 0 && <DemoFiles files={demoFiles} onPick={start} disabled={busy} />}
        </div>
      )}
    </>
  )
}

function Progress({ state }: { state: Extract<VerificationState, { status: 'running' }> }) {
  const { step } = state
  return (
    <div role="status" aria-live="polite" className="rounded-lg border border-slate-200 bg-white p-4">
      {step.step === 'hashing' ? (
        <ProgressBar value={step.progress} label={`Calcul de l'empreinte de ${state.fileName}…`} />
      ) : (
        <p className="animate-pulse text-sm text-slate-600">
          {step.step === 'lookup' ? 'Recherche dans le registre…' : 'Vérification de la fiche et de sa card…'}
        </p>
      )}
    </div>
  )
}

function DemoFiles({ files, onPick, disabled }: { files: DemoFile[]; onPick: (file: File) => void; disabled: boolean }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="font-medium text-slate-900">Mode démonstration</h2>
      <p className="mt-1 text-sm text-slate-600">Essayez avec un fichier fictif du registre simulé :</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {files.map(({ label, description, file }) => (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={() => onPick(file)}
            className="rounded-md border border-slate-300 px-3 py-2 text-left hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
          >
            <span className="block text-sm font-medium text-slate-900">{label}</span>
            <span className="block text-xs text-slate-500">{description}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
