import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.tsx'

/** Affiché quand l'identifiant de l'URL n'est pas un entier ≥ 1. */
export function InvalidId({ kind }: { kind: 'modèle' | 'dataset' }) {
  return (
    <PageHeader title="Identifiant invalide">
      <p>
        L'identifiant d'un {kind} est un nombre entier à partir de 1.{' '}
        <Link to="/verify" className="text-indigo-600 underline hover:text-indigo-800">
          Vérifier un modèle
        </Link>
      </p>
    </PageHeader>
  )
}
