import { createSHA256 } from 'hash-wasm'

/**
 * Hash au format bytes32 Solidity : "0x" + 64 caractères hexadécimaux minuscules.
 */
export type Bytes32Hex = `0x${string}`

/** Au-delà de cette taille, le fichier est haché en streaming avec hash-wasm. */
export const STREAMING_THRESHOLD = 100 * 1024 * 1024 // 100 Mo

/** Taille des blocs lus en mode streaming. */
export const DEFAULT_CHUNK_SIZE = 8 * 1024 * 1024 // 8 Mo

export interface HashOptions {
  /** Progression entre 0 et 1, appelée après chaque bloc en mode streaming. */
  onProgress?: (ratio: number) => void
}

const BYTES32_REGEX = /^0x[0-9a-f]{64}$/

/** Vérifie qu'une chaîne respecte le format bytes32 attendu par le contrat. */
export function isBytes32Hex(value: string): value is Bytes32Hex {
  return BYTES32_REGEX.test(value)
}

/** Convertit des octets bruts en chaîne "0x" + hexadécimal minuscule. */
export function bufferToHex(buffer: ArrayBuffer): Bytes32Hex {
  const hex = Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('')
  return `0x${hex}`
}

/** SHA-256 d'un texte encodé en UTF-8 (Web Crypto API). */
export async function sha256Text(text: string): Promise<Bytes32Hex> {
  const bytes = new TextEncoder().encode(text)
  return bufferToHex(await crypto.subtle.digest('SHA-256', bytes))
}

/**
 * SHA-256 d'un fichier, calculé entièrement dans le navigateur.
 * Les fichiers de plus de 100 Mo sont lus par blocs (hash-wasm) pour ne pas
 * charger tout le fichier en mémoire.
 */
export async function sha256File(file: Blob, options: HashOptions = {}): Promise<Bytes32Hex> {
  if (file.size > STREAMING_THRESHOLD) {
    return sha256FileStreaming(file, DEFAULT_CHUNK_SIZE, options)
  }
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  options.onProgress?.(1)
  return bufferToHex(digest)
}

/** SHA-256 d'un fichier lu par blocs de `chunkSize` octets (hash-wasm). */
export async function sha256FileStreaming(
  file: Blob,
  chunkSize: number = DEFAULT_CHUNK_SIZE,
  options: HashOptions = {},
): Promise<Bytes32Hex> {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new RangeError('chunkSize doit être un entier strictement positif')
  }

  const hasher = await createSHA256()
  hasher.init()

  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const chunk = await file.slice(offset, offset + chunkSize).arrayBuffer()
    hasher.update(new Uint8Array(chunk))
    options.onProgress?.(Math.min(offset + chunkSize, file.size) / file.size)
  }
  if (file.size === 0) options.onProgress?.(1)

  return `0x${hasher.digest('hex').toLowerCase()}`
}
