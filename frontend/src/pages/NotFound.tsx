import { MessagePage } from '../components/MessagePage.tsx'

export function NotFound() {
  return (
    <MessagePage title="Page introuvable" to="/" linkLabel="Retour à l'accueil">
      Cette adresse ne correspond à aucune page.
    </MessagePage>
  )
}
