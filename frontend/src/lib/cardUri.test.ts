import { describe, expect, it } from 'vitest'
import { IPFS_GATEWAY, cardFetchUrl, normalizeCardUri } from './cardUri.ts'

describe('normalizeCardUri', () => {
  it('garde un lien brut https tel quel', () => {
    const uri = 'https://raw.githubusercontent.com/alice/cards/main/iris.model-card.json'
    expect(normalizeCardUri(`  ${uri} `)).toEqual({ valid: true, uri, converted: false })
  })

  it('convertit un lien GitHub « blob » en lien brut', () => {
    expect(normalizeCardUri('https://github.com/alice/cards/blob/main/dir/iris.json')).toEqual({
      valid: true,
      uri: 'https://raw.githubusercontent.com/alice/cards/main/dir/iris.json',
      converted: true,
    })
  })

  it('convertit un lien Hugging Face « blob » en « resolve »', () => {
    expect(normalizeCardUri('https://huggingface.co/alice/iris/blob/main/card.json')).toMatchObject({
      uri: 'https://huggingface.co/alice/iris/resolve/main/card.json',
      converted: true,
    })
  })

  it('accepte ipfs:// sans modifier la casse du CID', () => {
    const uri = 'ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG/card.json'
    expect(normalizeCardUri(uri)).toEqual({ valid: true, uri, converted: false })
  })

  it('accepte les URI mock:// du mode démo', () => {
    expect(normalizeCardUri('mock://cards/1.json')).toMatchObject({ valid: true })
  })

  it.each([
    ['', /Collez/],
    ['http://exemple.org/card.json', /https/],
    ['ftp://exemple.org/card.json', /https:\/\/ ou ipfs/],
    ['pas une adresse', /invalide/],
  ])('refuse %j', (input, message) => {
    const result = normalizeCardUri(input)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(result.message.fr).toMatch(message)
  })
})

describe('cardFetchUrl', () => {
  it('passe par la passerelle pour ipfs://', () => {
    expect(cardFetchUrl('ipfs://bafy123/card.json')).toBe(`${IPFS_GATEWAY}bafy123/card.json`)
    expect(IPFS_GATEWAY).toMatch(/\/$/)
  })

  it('laisse les adresses https inchangées', () => {
    expect(cardFetchUrl('https://exemple.org/c.json')).toBe('https://exemple.org/c.json')
  })
})
