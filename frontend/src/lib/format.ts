import type { Lang } from './i18n.ts'

/** Abrège une adresse ou un hash : "0x1234…abcd". */
export function shortenAddress(value: string, start = 6, end = 4): string {
  if (value.length <= start + end + 1) return value
  return `${value.slice(0, start)}…${value.slice(-end)}`
}

const DATE_FORMATS: Record<Lang, Intl.DateTimeFormat> = {
  fr: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }),
  en: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' }),
}

/** "20 octobre 2026 à 16:35" ou "20 October 2026 at 16:35" (fuseau horaire du navigateur). */
export function formatDate(date: Date, lang: Lang): string {
  return DATE_FORMATS[lang].format(date)
}

/**
 * Identifiant du registre lu dans une URL ("42" -> 42n).
 * null si la valeur n'est pas un entier ≥ 1 (0 signifie « absent » dans le contrat).
 */
export function parseId(value: string | undefined): bigint | null {
  return value !== undefined && /^[1-9]\d*$/.test(value) ? BigInt(value) : null
}
