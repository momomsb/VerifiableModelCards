import { sha256File, sha256Text, type Bytes32Hex } from '../lib/hash.ts'
import { ApiError, type ApiService } from './api.ts'
import {
  NO_ID,
  RegistryError,
  type DatasetRecord,
  type ModelRecord,
  type RegistryService,
} from './registry.ts'

/*
 * Vérification d'un fichier de poids, en lecture seule (aucun portefeuille requis) :
 * hash local → verifyModel → getModel → dataset lié + intégrité de la card.
 */

export type VerificationStep =
  | { step: 'hashing'; progress: number }
  | { step: 'lookup' }
  | { step: 'details' }

export type CardIntegrity =
  /** Le texte servi au cardURI a exactement le hash enregistré. */
  | { status: 'valid' }
  /** La card a été modifiée depuis sa publication. */
  | { status: 'mismatch'; actualHash: Bytes32Hex }
  /** Impossible de télécharger la card (404, réseau, CORS...). */
  | { status: 'unavailable'; message: string }

export type VerificationResult =
  | { verified: false; fileName: string; weightsHash: Bytes32Hex }
  | {
      verified: true
      fileName: string
      weightsHash: Bytes32Hex
      model: ModelRecord
      /** null si le modèle n'est lié à aucun dataset. */
      dataset: DatasetRecord | null
      card: CardIntegrity
    }

export interface VerifyDeps {
  registry: RegistryService
  api: ApiService
  onStep?: (step: VerificationStep) => void
}

export async function verifyModelFile(file: File, deps: VerifyDeps): Promise<VerificationResult> {
  const { registry, api, onStep } = deps

  onStep?.({ step: 'hashing', progress: 0 })
  const weightsHash = await sha256File(file, {
    onProgress: (progress) => onStep?.({ step: 'hashing', progress }),
  })

  onStep?.({ step: 'lookup' })
  const id = await registry.verifyModel(weightsHash)
  if (id === NO_ID) return { verified: false, fileName: file.name, weightsHash }

  onStep?.({ step: 'details' })
  const model = await registry.getModel(id)
  if (!model) {
    throw new RegistryError(
      'RPC_ERROR',
      `Le registre indique le modèle n° ${id} mais ne renvoie pas ses détails.`,
    )
  }

  const [dataset, card] = await Promise.all([
    model.datasetId === NO_ID ? null : registry.getDataset(model.datasetId),
    checkCardIntegrity(api, model.cardURI, model.cardHash),
  ])
  return { verified: true, fileName: file.name, weightsHash, model, dataset, card }
}

/** Télécharge la card et compare son hash à celui enregistré sur la blockchain. */
export async function checkCardIntegrity(
  api: ApiService,
  cardURI: string,
  expectedHash: Bytes32Hex,
): Promise<CardIntegrity> {
  let json: string
  try {
    json = await api.fetchCard(cardURI)
  } catch (error) {
    return { status: 'unavailable', message: describeCardError(error) }
  }
  const actualHash = await sha256Text(json)
  return actualHash === expectedHash ? { status: 'valid' } : { status: 'mismatch', actualHash }
}

function describeCardError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'NOT_FOUND':
        return 'la card est introuvable à son adresse (404).'
      case 'NETWORK_ERROR':
        return "le serveur de la card est injoignable ou bloque l'accès (CORS)."
    }
  }
  return error instanceof Error ? error.message : String(error)
}
