import { describe, expect, it } from 'vitest'
import { sha256Text } from '../lib/hash.ts'
import { DEMO_CARD_JSON, DEMO_CONTENTS, DEMO_HASHES, MOCK_SEED } from './mockSeed.ts'

describe('mockSeed', () => {
  it.each(Object.entries(DEMO_CONTENTS))('le hash de %s correspond à son contenu', async (key, content) => {
    await expect(sha256Text(content)).resolves.toBe(DEMO_HASHES[key as keyof typeof DEMO_HASHES])
  })

  it.each(Object.entries(DEMO_CARD_JSON))('le hash de %s correspond à la card publiée', async (key, json) => {
    await expect(sha256Text(json)).resolves.toBe(DEMO_HASHES[key as keyof typeof DEMO_HASHES])
  })

  it('les IDs sont contigus à partir de 1', () => {
    expect(MOCK_SEED.registry.datasets.map((d) => d.id)).toEqual([1n, 2n])
    expect(MOCK_SEED.registry.models.map((m) => m.id)).toEqual([1n, 2n, 3n])
  })

  it('chaque cardURI du registre est servie par le backend mock', () => {
    const records = [...MOCK_SEED.registry.datasets, ...MOCK_SEED.registry.models]
    for (const { cardURI } of records) expect(MOCK_SEED.cards).toHaveProperty([cardURI])
  })

  it('seule la card de sentiment-fr a été modifiée', async () => {
    const altered = []
    for (const { cardURI, cardHash, name } of MOCK_SEED.registry.models) {
      if ((await sha256Text(MOCK_SEED.cards[cardURI]!)) !== cardHash) altered.push(name)
    }
    expect(altered).toEqual(['sentiment-fr'])
  })
})
