import { describe, expect, it } from 'vitest'
import { parseMetrics } from './metrics.ts'

describe('parseMetrics', () => {
  it('lit une métrique par ligne, avec jeu de test facultatif', () => {
    expect(parseMetrics('accuracy = 0.95 (iris_test)\n\n  f1=0,93  ')).toEqual({
      ok: true,
      metrics: [
        { name: 'accuracy', value: 0.95, testSet: 'iris_test' },
        { name: 'f1', value: 0.93 },
      ],
    })
  })

  it('accepte un texte vide (le backend exige ensuite au moins une métrique)', () => {
    expect(parseMetrics('  \n')).toEqual({ ok: true, metrics: [] })
  })

  it('indique la ligne mal formée', () => {
    const result = parseMetrics('accuracy = 0.95\nprécision : élevée')
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error.fr).toMatch(/^Ligne 2 :/)
  })
})
