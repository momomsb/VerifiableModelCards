import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.tsx'
import { linkClass, secondaryButton } from '../components/styles.ts'

/* États communs des fiches modèle et dataset : chargement, erreur, ID absent du registre. */

export function Loading({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p role="status" className="animate-pulse text-slate-600">
        Lecture du registre sur la blockchain…
      </p>
    </>
  )
}

export function LoadError({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <>
      <PageHeader title={title} />
      <div role="alert" className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
        <p className="font-semibold">Impossible de lire le registre</p>
        <p className="text-sm">{message}</p>
        <button type="button" onClick={onRetry} className={secondaryButton}>
          Réessayer
        </button>
      </div>
    </>
  )
}

export function NotRegistered({ title, kind }: { title: string; kind: 'modèle' | 'dataset' }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="text-slate-700">
        Aucun {kind} n'est enregistré sous ce numéro.{' '}
        <Link to="/verify" className={linkClass}>
          Vérifier un modèle
        </Link>
      </p>
    </>
  )
}
