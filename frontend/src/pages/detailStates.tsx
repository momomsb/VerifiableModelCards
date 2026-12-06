import { LoaderCircle } from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { MessagePage } from '../components/MessagePage.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { secondaryButton } from '../components/styles.ts'

/* États communs des fiches modèle et dataset : chargement, erreur, ID absent du registre. */

export function Loading({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p role="status" className="flex items-center gap-3 text-lg text-muted">
        <LoaderCircle className="size-6 animate-spin text-brand" />
        Lecture du registre sur la blockchain…
      </p>
    </>
  )
}

export function LoadError({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="space-y-6">
        <Alert tone="bad" role="alert" title="Impossible de lire le registre">
          {message}
        </Alert>
        <button type="button" onClick={onRetry} className={secondaryButton}>
          Réessayer
        </button>
      </div>
    </>
  )
}

export function NotRegistered({ title, kind }: { title: string; kind: 'modèle' | 'dataset' }) {
  return (
    <MessagePage title={title} to="/verify" linkLabel="Vérifier un modèle">
      Aucun {kind} n'est enregistré sous ce numéro.
    </MessagePage>
  )
}
