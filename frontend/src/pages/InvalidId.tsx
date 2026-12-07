import { MessagePage } from '../components/MessagePage.tsx'
import { useI18n } from '../lib/i18n.ts'

/** Affiché quand l'identifiant de l'URL n'est pas un entier ≥ 1. */
export function InvalidId({ kind }: { kind: 'model' | 'dataset' }) {
  const { t } = useI18n()
  return (
    <MessagePage
      title={t('Identifiant invalide', 'Invalid ID')}
      to="/verify"
      linkLabel={t('Vérifier un modèle', 'Verify a model')}
    >
      {kind === 'model'
        ? t("L'identifiant d'un modèle est un nombre entier à partir de 1.", 'A model ID is a whole number starting at 1.')
        : t(
            "L'identifiant d'un dataset est un nombre entier à partir de 1.",
            'A dataset ID is a whole number starting at 1.',
          )}
    </MessagePage>
  )
}
