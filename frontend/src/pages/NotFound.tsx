import { MessagePage } from '../components/MessagePage.tsx'
import { useI18n } from '../lib/i18n.ts'

export function NotFound() {
  const { t } = useI18n()
  return (
    <MessagePage
      title={t('Page introuvable', 'Page not found')}
      to="/"
      linkLabel={t("Retour à l'accueil", 'Back to the home page')}
    >
      {t('Cette adresse ne correspond à aucune page.', 'This address does not match any page.')}
    </MessagePage>
  )
}
