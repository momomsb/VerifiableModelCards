import { sha256File, sha256Text, type Bytes32Hex } from '../lib/hash.ts'
import { errorText, text, type Localized } from '../lib/i18n.ts'
import { ApiError, type ApiService } from './api.ts'
import {
  NO_ID,
  RegistryError,
  type DatasetRecord,
  type ModelRecord,
  type RegistryService,
} from './registry.ts'

/*
 * Vérification d'un fichier (poids d'un modèle ou données d'un dataset), en lecture seule
 * (aucun portefeuille requis) : hash local → verifyModel et datasetIdByHash → fiche
 * enregistrée + intégrité de la card. Le type du fichier est reconnu grâce au registre :
 * l'utilisateur n'a pas à le préciser.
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
  | { status: 'unavailable'; message: Localized }

export type VerificationResult =
  /** Le hash ne correspond ni à un modèle ni à un dataset enregistré. */
  | { verified: false; fileName: string; fileHash: Bytes32Hex }
  /** Le fichier est le fichier de poids d'un modèle enregistré. */
  | {
      verified: true
      kind: 'model'
      fileName: string
      fileHash: Bytes32Hex
      model: ModelRecord
      /** null si le modèle n'est lié à aucun dataset. */
      dataset: DatasetRecord | null
      card: CardIntegrity
    }
  /** Le fichier est le fichier de données d'un dataset enregistré. */
  | {
      verified: true
      kind: 'dataset'
      fileName: string
      fileHash: Bytes32Hex
      dataset: DatasetRecord
      card: CardIntegrity
    }

export interface VerifyDeps {
  registry: RegistryService
  api: ApiService
  onStep?: (step: VerificationStep) => void
}

export async function verifyFile(file: File, deps: VerifyDeps): Promise<VerificationResult> {
  const { registry, api, onStep } = deps

  onStep?.({ step: 'hashing', progress: 0 })
  const fileHash = await sha256File(file, {
    onProgress: (progress) => onStep?.({ step: 'hashing', progress }),
  })

  // Les deux recherches partent en même temps : une seule attente réseau.
  onStep?.({ step: 'lookup' })
  const [modelId, datasetId] = await Promise.all([
    registry.verifyModel(fileHash),
    registry.datasetIdByHash(fileHash),
  ])

  // Un même fichier pourrait en théorie être enregistré comme modèle et comme dataset :
  // le modèle est alors privilégié.
  if (modelId !== NO_ID) {
    onStep?.({ step: 'details' })
    const model = await registry.getModel(modelId)
    if (!model) throw inconsistentRegistry('model', modelId)
    const [dataset, card] = await Promise.all([
      model.datasetId === NO_ID ? null : registry.getDataset(model.datasetId),
      checkCardIntegrity(api, model.cardURI, model.cardHash),
    ])
    return { verified: true, kind: 'model', fileName: file.name, fileHash, model, dataset, card }
  }

  if (datasetId !== NO_ID) {
    onStep?.({ step: 'details' })
    const dataset = await registry.getDataset(datasetId)
    if (!dataset) throw inconsistentRegistry('dataset', datasetId)
    const card = await checkCardIntegrity(api, dataset.cardURI, dataset.cardHash)
    return { verified: true, kind: 'dataset', fileName: file.name, fileHash, dataset, card }
  }

  return { verified: false, fileName: file.name, fileHash }
}

/** Le registre connaît le hash mais pas la fiche correspondante : réponse incohérente du nœud RPC. */
export function inconsistentRegistry(kind: 'model' | 'dataset', id: bigint): RegistryError {
  const kindFr = kind === 'model' ? 'modèle' : 'dataset'
  return new RegistryError(
    'RPC_ERROR',
    text(
      `Le registre indique le ${kindFr} n° ${id} mais ne renvoie pas ses détails.`,
      `The registry points to ${kind} #${id} but does not return its details.`,
    ),
  )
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

function describeCardError(error: unknown): Localized {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'NOT_FOUND':
        return text('la card est introuvable à son adresse (404).', 'the card was not found at its address (404).')
      case 'NETWORK_ERROR':
        return text(
          "le serveur de la card est injoignable ou bloque l'accès (CORS).",
          'the card server is unreachable or blocks access (CORS).',
        )
    }
  }
  return errorText(error)
}
