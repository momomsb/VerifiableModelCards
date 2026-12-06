import { MessagePage } from '../components/MessagePage.tsx'

/** Affiché quand l'identifiant de l'URL n'est pas un entier ≥ 1. */
export function InvalidId({ kind }: { kind: 'modèle' | 'dataset' }) {
  return (
    <MessagePage title="Identifiant invalide" to="/verify" linkLabel="Vérifier un modèle">
      L'identifiant d'un {kind} est un nombre entier à partir de 1.
    </MessagePage>
  )
}
