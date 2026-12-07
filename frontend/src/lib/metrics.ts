import type { Metric } from '../services/api.ts'
import { text, type Localized } from './i18n.ts'

/** Exemple affiché dans le formulaire et dans les messages d'erreur. */
export const METRICS_EXAMPLE = 'accuracy = 0.95 (iris_test)'

/** Une ligne : « nom = valeur », suivie éventuellement du jeu de test entre parenthèses. */
const LINE = /^(.+?)\s*=\s*([-+]?\d+(?:[.,]\d+)?)\s*(?:\(([^)]*)\))?$/

export type ParsedMetrics = { ok: true; metrics: Metric[] } | { ok: false; error: Localized }

/**
 * Lit les métriques saisies dans le formulaire, une par ligne :
 *   accuracy = 0.95 (iris_test)
 *   f1 = 0,93
 * Les lignes vides sont ignorées ; la virgule décimale est acceptée.
 */
export function parseMetrics(input: string): ParsedMetrics {
  const metrics: Metric[] = []
  const lines = input.split(/\r?\n/)
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim()
    if (line === '') continue
    const match = LINE.exec(line)
    if (!match) {
      return {
        ok: false,
        error: text(
          `Ligne ${index + 1} : format attendu « nom = valeur », ex : ${METRICS_EXAMPLE}.`,
          `Line ${index + 1}: expected format "name = value", e.g. ${METRICS_EXAMPLE}.`,
        ),
      }
    }
    const [, name, value, testSet] = match
    metrics.push({
      name: name!.trim(),
      value: Number(value!.replace(',', '.')),
      ...(testSet?.trim() ? { testSet: testSet.trim() } : {}),
    })
  }
  return { ok: true, metrics }
}
