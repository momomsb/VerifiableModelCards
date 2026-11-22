import * as hashWasm from 'hash-wasm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  STREAMING_THRESHOLD,
  isBytes32Hex,
  sha256File,
  sha256FileStreaming,
  sha256Text,
} from './hash.ts'

vi.mock('hash-wasm', { spy: true })

// Vecteurs de test SHA-256 (FIPS 180-2 / NIST).
const VECTORS = [
  {
    label: 'chaîne vide',
    input: '',
    hash: '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  },
  {
    label: '"abc"',
    input: 'abc',
    hash: '0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  },
  {
    label: 'message de 448 bits',
    input: 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
    hash: '0x248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  },
  {
    label: 'texte UTF-8 non ASCII',
    input: 'Modèle d’IA ✓',
    hash: '0x1a98a8630fdd7c25c94b2b614bbe300bee0ca30962aafd246048ba0596abef7a',
  },
] as const

const ONE_MILLION_A = 'a'.repeat(1_000_000)
const ONE_MILLION_A_HASH = '0xcdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'

function makeFile(content: string, name = 'fichier.bin'): File {
  return new File([content], name)
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('sha256Text', () => {
  it.each(VECTORS)('hache correctement $label', async ({ input, hash }) => {
    await expect(sha256Text(input)).resolves.toBe(hash)
  })

  it('renvoie le format bytes32 : 0x + 64 hex minuscules', async () => {
    const hash = await sha256Text('abc')
    expect(hash).toMatch(/^0x[0-9a-f]{64}$/)
    expect(isBytes32Hex(hash)).toBe(true)
  })
})

describe('sha256File', () => {
  it.each(VECTORS)('hache correctement un fichier contenant $label', async ({ input, hash }) => {
    await expect(sha256File(makeFile(input))).resolves.toBe(hash)
  })

  it('donne le même hash que sha256Text pour un même contenu', async () => {
    const text = '{"name":"model-card","version":"1.0.0"}'
    await expect(sha256File(makeFile(text))).resolves.toBe(await sha256Text(text))
  })

  it("n'utilise pas hash-wasm sous le seuil de 100 Mo", async () => {
    await sha256File(makeFile('abc'))
    expect(hashWasm.createSHA256).not.toHaveBeenCalled()
  })

  it('passe en streaming (hash-wasm) au-delà de 100 Mo', async () => {
    // Fichier simulé : on annonce une taille > 100 Mo sans allouer 100 Mo en mémoire.
    const real = makeFile('abc')
    const fake = {
      size: STREAMING_THRESHOLD + 1,
      slice: (start: number, end: number) => real.slice(start, end),
    } as unknown as Blob

    await expect(sha256File(fake)).resolves.toBe(VECTORS[1].hash)
    expect(hashWasm.createSHA256).toHaveBeenCalledOnce()
  })

  it('signale la progression jusqu’à 1', async () => {
    const onProgress = vi.fn()
    await sha256File(makeFile('abc'), { onProgress })
    expect(onProgress).toHaveBeenLastCalledWith(1)
  })
})

describe('sha256FileStreaming', () => {
  it.each(VECTORS)('hache correctement $label', async ({ input, hash }) => {
    await expect(sha256FileStreaming(makeFile(input))).resolves.toBe(hash)
  })

  it('donne le bon hash avec des blocs de 1 octet', async () => {
    await expect(sha256FileStreaming(makeFile('abc'), 1)).resolves.toBe(VECTORS[1].hash)
  })

  // Tailles autour de 64 octets : frontières de bloc interne de SHA-256.
  it.each([63, 64, 65, 4096, 65_536])(
    'donne le bon hash pour un million de "a" avec des blocs de %i octets',
    async (chunkSize) => {
      await expect(sha256FileStreaming(makeFile(ONE_MILLION_A), chunkSize)).resolves.toBe(
        ONE_MILLION_A_HASH,
      )
    },
  )

  it('rapporte une progression croissante terminée à 1', async () => {
    const onProgress = vi.fn()
    await sha256FileStreaming(makeFile(ONE_MILLION_A), 300_000, { onProgress })

    const ratios = onProgress.mock.calls.map(([ratio]) => ratio as number)
    expect(ratios).toEqual([0.3, 0.6, 0.9, 1])
  })

  it('rapporte une progression de 1 pour un fichier vide', async () => {
    const onProgress = vi.fn()
    await sha256FileStreaming(makeFile(''), 1024, { onProgress })
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('rejette une taille de bloc invalide', async () => {
    await expect(sha256FileStreaming(makeFile('abc'), 0)).rejects.toThrow(RangeError)
    await expect(sha256FileStreaming(makeFile('abc'), 1.5)).rejects.toThrow(RangeError)
  })
})

describe('isBytes32Hex', () => {
  it('accepte un hash bien formé', () => {
    expect(isBytes32Hex(VECTORS[1].hash)).toBe(true)
  })

  it.each([
    ['sans préfixe 0x', VECTORS[1].hash.slice(2)],
    ['en majuscules', `0x${VECTORS[1].hash.slice(2).toUpperCase()}`],
    ['trop court', VECTORS[1].hash.slice(0, -1)],
    ['trop long', `${VECTORS[1].hash}0`],
    ['caractère non hexadécimal', `${VECTORS[1].hash.slice(0, -1)}g`],
  ])('refuse un hash %s', (_label, value) => {
    expect(isBytes32Hex(value)).toBe(false)
  })
})
