import type { FileLookupState } from '../../hooks/useFileLookup.ts'
import { ProgressBar } from '../ProgressBar.tsx'

/** Avancement du hash local puis de la recherche dans le registre. */
export function FileLookupStatus({ state }: { state: FileLookupState<unknown> }) {
  switch (state.status) {
    case 'hashing':
      return (
        <div role="status" className="rounded-lg border border-slate-200 bg-white p-4">
          <ProgressBar value={state.progress} label={`Calcul de l'empreinte de ${state.fileName}…`} />
        </div>
      )
    case 'lookup':
      return (
        <p role="status" className="animate-pulse text-sm text-slate-600">
          Recherche dans le registre…
        </p>
      )
    case 'error':
      return (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          Échec pour {state.fileName} : {state.message}
        </p>
      )
    default:
      return null
  }
}
