import { Languages } from 'lucide-react'
import { setLang, useI18n } from '../lib/i18n.ts'
import { smallSecondaryButton } from './styles.ts'

/** Bouton qui passe l'interface dans l'autre langue ; il est écrit dans cette autre langue. */
export function LanguageSwitch() {
  const { lang } = useI18n()
  const other = lang === 'fr' ? 'en' : 'fr'
  return (
    <button type="button" lang={other} onClick={() => setLang(other)} className={smallSecondaryButton}>
      <Languages className="size-4" />
      {other === 'en' ? 'English' : 'Français'}
    </button>
  )
}
