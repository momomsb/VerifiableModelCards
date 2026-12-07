import { cardFetchUrl } from '../lib/cardUri.ts'
import { text } from '../lib/i18n.ts'
import { ApiError } from './api.ts'

/**
 * Télécharge le texte exact d'une card publiée (https:// ou ipfs:// via une passerelle).
 * Utilisé par le mock et par le futur client HTTP : la card n'est pas servie par le backend
 * mais par l'hébergeur choisi par l'utilisateur.
 */
export async function fetchCardOverHttp(uri: string): Promise<string> {
  const url = cardFetchUrl(uri)
  let response: Response
  try {
    // no-store : une card republiée doit être relue, pas servie depuis le cache du navigateur.
    response = await fetch(url, { cache: 'no-store' })
  } catch (error) {
    // fetch échoue sans détail en cas de CORS, de DNS ou de coupure réseau.
    throw new ApiError(
      'NETWORK_ERROR',
      text(`Impossible de télécharger ${url} (réseau ou CORS).`, `Could not download ${url} (network or CORS).`),
      { cause: error },
    )
  }
  if (response.status === 404) {
    throw new ApiError('NOT_FOUND', text(`Card introuvable à l'adresse ${url}.`, `No card found at ${url}.`), {
      status: 404,
    })
  }
  if (!response.ok) {
    throw new ApiError(
      'SERVER_ERROR',
      text(`Le serveur de la card a répondu ${response.status}.`, `The card server answered ${response.status}.`),
      { status: response.status },
    )
  }
  return response.text()
}
