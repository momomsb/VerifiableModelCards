import { useSyncExternalStore, type ReactNode } from 'react'

/*
 * Langue de l'interface : français (par défaut) ou anglais.
 * Les deux versions d'un texte sont écrites côte à côte, là où il est affiché :
 *   const { t } = useI18n()
 *   t('Vérifier un fichier', 'Verify a file')
 * Un texte créé hors d'un composant (erreur, constante) garde ses deux versions avec
 * text(fr, en) ; il est choisi à l'affichage avec t(texte), donc il suit un changement de langue.
 *
 * Seule l'interface est traduite : jamais les cards, les noms ni les motifs enregistrés.
 */

export type Lang = 'fr' | 'en'

/** Un texte dans les deux langues. */
export interface Localized {
  fr: string
  en: string
}

export function text(fr: string, en: string): Localized {
  return { fr, en }
}

/** Texte non traduisible (message d'une bibliothèque...) : identique dans les deux langues. */
export function sameText(value: string): Localized {
  return { fr: value, en: value }
}

/** Erreur dont le message existe dans les deux langues ; `message` contient la version française. */
export class LocalizedError extends Error {
  readonly text: Localized

  constructor(message: Localized, options?: ErrorOptions) {
    super(message.fr, options)
    this.name = 'LocalizedError'
    this.text = message
  }
}

/** Message affichable d'une erreur quelconque. */
export function errorText(error: unknown): Localized {
  if (error instanceof LocalizedError) return error.text
  return sameText(error instanceof Error ? error.message : String(error))
}

const STORAGE_KEY = 'vmc-lang'

/** Langue choisie lors d'une visite précédente, sinon le français. */
function savedLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'fr'
  } catch {
    return 'fr' // stockage bloqué par le navigateur
  }
}

let current: Lang = savedLang()
const listeners = new Set<() => void>()

/** Attribut <html lang> : prononciation des lecteurs d'écran et traduction automatique. */
function updateDocument(): void {
  // Absent quand les services sont testés sans navigateur (environnement node).
  if (typeof document !== 'undefined') document.documentElement.lang = current
}
updateDocument()

/** Change la langue de toute l'interface et retient ce choix dans le navigateur. */
export function setLang(lang: Lang): void {
  current = lang
  updateDocument()
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Stockage bloqué : le choix vaut jusqu'au rechargement de la page.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** t(texte) ou t(fr, en) ; la seconde forme accepte aussi du JSX. */
interface Translate {
  (value: Localized): string
  (fr: string, en: string): string
  (fr: ReactNode, en: ReactNode): ReactNode
}

function translator(lang: Lang): Translate {
  return ((first: Localized | ReactNode, en?: ReactNode) => {
    if (en === undefined) return (first as Localized)[lang]
    return lang === 'fr' ? first : en
  }) as Translate
}

const TRANSLATORS: Record<Lang, Translate> = { fr: translator('fr'), en: translator('en') }

/** Langue courante et fonction de traduction ; le composant se met à jour si la langue change. */
export function useI18n(): { lang: Lang; t: Translate } {
  const lang = useSyncExternalStore(subscribe, () => current)
  return { lang, t: TRANSLATORS[lang] }
}
