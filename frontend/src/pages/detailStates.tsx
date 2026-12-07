import { LoaderCircle } from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { MessagePage } from '../components/MessagePage.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { secondaryButton } from '../components/styles.ts'
import { useI18n, type Localized } from '../lib/i18n.ts'

/* États communs des fiches modèle et dataset : chargement, erreur, ID absent du registre. */

export function Loading({ title }: { title: string }) {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={title} />
      <p role="status" className="flex items-center gap-3 text-lg text-muted">
        <LoaderCircle className="size-6 animate-spin text-brand" />
        {t('Lecture du registre sur la blockchain…', 'Reading the registry on the blockchain…')}
      </p>
    </>
  )
}

export function LoadError({ title, message, onRetry }: { title: string; message: Localized; onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={title} />
      <div className="space-y-6">
        <Alert tone="bad" role="alert" title={t('Impossible de lire le registre', 'Could not read the registry')}>
          {t(message)}
        </Alert>
        <button type="button" onClick={onRetry} className={secondaryButton}>
          {t('Réessayer', 'Try again')}
        </button>
      </div>
    </>
  )
}

export function NotRegistered({ title, kind }: { title: string; kind: 'model' | 'dataset' }) {
  const { t } = useI18n()
  return (
    <MessagePage title={title} to="/verify" linkLabel={t('Vérifier un modèle', 'Verify a model')}>
      {kind === 'model'
        ? t("Aucun modèle n'est enregistré sous ce numéro.", 'No model is registered under this number.')
        : t("Aucun dataset n'est enregistré sous ce numéro.", 'No dataset is registered under this number.')}
    </MessagePage>
  )
}
