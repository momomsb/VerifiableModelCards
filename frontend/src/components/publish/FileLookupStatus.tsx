import { LoaderCircle } from 'lucide-react'
import type { FileLookupState } from '../../hooks/useFileLookup.ts'
import { Alert } from '../Alert.tsx'
import { ProgressBar } from '../ProgressBar.tsx'
import { panelClass } from '../styles.ts'

/** Avancement du hash local puis de la recherche dans le registre. */
export function FileLookupStatus({ state }: { state: FileLookupState<unknown> }) {
  switch (state.status) {
    case 'hashing':
      return (
        <div role="status" className={`p-5 ${panelClass}`}>
          <ProgressBar value={state.progress} label={`Calcul de l'empreinte de ${state.fileName}…`} />
        </div>
      )
    case 'lookup':
      return (
        <p role="status" className={`flex items-center gap-3 p-5 font-semibold ${panelClass}`}>
          <LoaderCircle className="size-5 shrink-0 animate-spin text-brand" />
          Recherche dans le registre…
        </p>
      )
    case 'error':
      return (
        <Alert tone="bad" role="alert">
          Échec pour {state.fileName} : {state.message}
        </Alert>
      )
    default:
      return null
  }
}
