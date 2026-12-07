import { LoaderCircle } from 'lucide-react'
import type { FileLookupState } from '../../hooks/useFileLookup.ts'
import { useI18n } from '../../lib/i18n.ts'
import { Alert } from '../Alert.tsx'
import { ProgressBar } from '../ProgressBar.tsx'
import { panelClass } from '../styles.ts'

/** Avancement du hash local puis de la recherche dans le registre. */
export function FileLookupStatus({ state }: { state: FileLookupState<unknown> }) {
  const { t } = useI18n()
  switch (state.status) {
    case 'hashing':
      return (
        <div role="status" className={`p-5 ${panelClass}`}>
          <ProgressBar
            value={state.progress}
            label={t(`Calcul de l'empreinte de ${state.fileName}…`, `Computing the fingerprint of ${state.fileName}…`)}
          />
        </div>
      )
    case 'lookup':
      return (
        <p role="status" className={`flex items-center gap-3 p-5 font-semibold ${panelClass}`}>
          <LoaderCircle className="size-5 shrink-0 animate-spin text-brand" />
          {t('Recherche dans le registre…', 'Searching the registry…')}
        </p>
      )
    case 'error':
      return (
        <Alert tone="bad" role="alert">
          {t(
            `Échec pour ${state.fileName} : ${state.message.fr}`,
            `Failed for ${state.fileName}: ${state.message.en}`,
          )}
        </Alert>
      )
    default:
      return null
  }
}
