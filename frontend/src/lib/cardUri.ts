import { text, type Localized } from './i18n.ts'

/*
 * Adresses (cardURI) des cards publiées par l'utilisateur : GitHub, Hugging Face, IPFS.
 * L'URI normalisée est celle enregistrée sur la blockchain : elle doit renvoyer le texte
 * brut de la card, pas une page web qui l'affiche.
 */

/** Passerelle HTTP utilisée pour lire les URI ipfs:// (avec / final). */
export const IPFS_GATEWAY = (import.meta.env.VITE_IPFS_GATEWAY || 'https://ipfs.io/ipfs/').replace(/\/*$/, '/')

export type CardUriCheck =
  | { valid: true; uri: string; /** true si l'adresse collée a été convertie en lien brut. */ converted: boolean }
  | { valid: false; message: Localized }

const IPFS_URI = /^ipfs:\/\/[A-Za-z0-9]+(\/\S*)?$/
const MOCK_URI = /^mock:\/\/\S+$/

const BAD_SCHEME = text(
  'Adresse invalide : elle doit commencer par https:// ou ipfs://.',
  'Invalid address: it must start with https:// or ipfs://.',
)

function invalid(message: Localized): CardUriCheck {
  return { valid: false, message }
}

/**
 * Vérifie l'adresse collée et convertit les liens « page web » en liens bruts :
 *   github.com/u/r/blob/main/card.json        → raw.githubusercontent.com/u/r/main/card.json
 *   huggingface.co/u/r/blob/main/card.json    → huggingface.co/u/r/resolve/main/card.json
 * Schémas acceptés : https://, ipfs://, et mock:// (cards simulées du mode démo).
 */
export function normalizeCardUri(input: string): CardUriCheck {
  const raw = input.trim()
  if (raw === '') return invalid(text("Collez l'adresse de la card publiée.", 'Paste the address of the published card.'))
  if (IPFS_URI.test(raw) || MOCK_URI.test(raw)) return { valid: true, uri: raw, converted: false }
  if (/^http:\/\//i.test(raw)) {
    return invalid(
      text(
        'Utilisez une adresse https:// : le navigateur bloque les adresses http:// non sécurisées.',
        'Use an https:// address: browsers block insecure http:// addresses.',
      ),
    )
  }

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return invalid(BAD_SCHEME)
  }
  if (url.protocol !== 'https:') return invalid(BAD_SCHEME)

  const converted = toRawUrl(url)
  return converted === null ? { valid: true, uri: raw, converted: false } : { valid: true, uri: converted, converted: true }
}

/** Lien brut équivalent à une page GitHub / Hugging Face, ou null si rien à convertir. */
function toRawUrl(url: URL): string | null {
  const path = url.pathname
  if (url.hostname === 'github.com') {
    // /owner/repo/blob/ref/chemin ou /owner/repo/raw/ref/chemin
    const match = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(path)
    if (match) return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}`
  }
  if (url.hostname === 'huggingface.co' && path.includes('/blob/')) {
    return `https://huggingface.co${path.replace('/blob/', '/resolve/')}`
  }
  return null
}

/** URL HTTP à télécharger pour lire la card (passerelle pour ipfs://). */
export function cardFetchUrl(uri: string): string {
  return uri.startsWith('ipfs://') ? `${IPFS_GATEWAY}${uri.slice('ipfs://'.length)}` : uri
}
