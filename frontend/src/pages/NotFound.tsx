import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader.tsx'

export function NotFound() {
  return (
    <PageHeader title="Page introuvable">
      <p>
        Cette adresse ne correspond à aucune page.{' '}
        <Link to="/" className="text-indigo-600 underline hover:text-indigo-800">
          Retour à l'accueil
        </Link>
      </p>
    </PageHeader>
  )
}
