import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ModelStatusBadge } from '../components/Badge.tsx'
import { MessagePage } from '../components/MessagePage.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { Seal } from '../components/Seal.tsx'
import { panelClass } from '../components/styles.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { getRegistry, type ModelSummary } from '../services/index.ts'
import { LoadError, Loading } from './detailStates.tsx'

const TITLE = 'Modèles enregistrés'

/** Liste de tous les modèles du registre ; chaque ligne mène à la fiche /models/:id. */
export function Models() {
  // Lue directement dans le contrat : ni MetaMask ni backend nécessaires.
  const { state, reload } = useAsync(async () => getRegistry().getModels(), 'models')

  if (state.status === 'loading') return <Loading title={TITLE} />
  if (state.status === 'error') return <LoadError title={TITLE} message={state.message} onRetry={reload} />
  if (state.data.length === 0) {
    return (
      <MessagePage title={TITLE} to="/publish" linkLabel="Publier un modèle">
        Aucun modèle n'est encore enregistré.
      </MessagePage>
    )
  }

  // Du plus récent au plus ancien.
  const models = [...state.data].sort((a, b) => Number(b.id - a.id))

  return (
    <>
      <PageHeader title={TITLE}>
        <p>Cliquez sur un modèle pour ouvrir sa fiche.</p>
      </PageHeader>
      <ul className="space-y-4">
        {models.map((model) => (
          <li key={model.id.toString()}>
            <ModelLink model={model} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Une ligne de la liste : toute la ligne est cliquable. */
function ModelLink({ model }: { model: ModelSummary }) {
  return (
    <Link
      to={`/models/${model.id}`}
      className={`flex items-center gap-4 p-4 transition-colors hover:border-brand hover:bg-brand-soft sm:gap-6 sm:px-6 ${panelClass}`}
    >
      <Seal hash={model.weightsHash} className="size-16 text-brand sm:size-20" />
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <span className="min-w-0">
          <span className="block text-muted">Modèle n° {model.id.toString()}</span>{' '}
          <span className="block text-xl font-semibold wrap-anywhere text-ink">
            {model.name} {model.version}
          </span>
        </span>{' '}
        <ModelStatusBadge deprecated={model.deprecated} />
      </span>
      <ChevronRight className="size-6 shrink-0 text-brand" />
    </Link>
  )
}
