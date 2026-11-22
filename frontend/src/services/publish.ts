import type { Bytes32Hex } from '../lib/hash.ts'
import type { RegisterDatasetInput, RegisterModelInput, RegisterResult, RegistryService, TxHash, WriteOptions } from './registry.ts'

/*
 * Publication d'un modèle (page /publish), indépendante de React :
 * nom des fichiers de card, puis enregistrement du dataset et du modèle avec le suivi
 * de chaque transaction. La vérification des cards publiées réutilise checkCardIntegrity
 * (verification.ts).
 */

/** État d'une transaction d'enregistrement, tel qu'affiché par TxStatus. */
export type TxState =
  | { status: 'idle' }
  /** MetaMask attend la signature de l'utilisateur. */
  | { status: 'signing' }
  /** Signée et envoyée, en attente d'inclusion dans un bloc. */
  | { status: 'pending'; txHash: TxHash }
  /** Minée : `id` est lu dans l'event du reçu. */
  | { status: 'confirmed'; txHash: TxHash; id: bigint }
  /** Refusée, rejetée par le contrat ou réseau en erreur. txHash si elle avait été envoyée. */
  | { status: 'failed'; message: string; txHash: TxHash | null }

export const TX_IDLE: TxState = { status: 'idle' }

export type TxKind = 'dataset' | 'model'

export interface RegistrationRequest {
  /** Dataset déjà enregistré (ID connu) ou à enregistrer d'abord. */
  dataset: { kind: 'existing'; id: bigint } | { kind: 'new'; input: RegisterDatasetInput }
  /** Le datasetId est fourni par `dataset`. */
  model: Omit<RegisterModelInput, 'datasetId'>
}

export interface RegistrationIds {
  datasetId: bigint
  modelId: bigint
}

/**
 * registerDataset (si le dataset est nouveau) puis registerModel avec le datasetId obtenu.
 * Ne lève jamais : chaque étape est signalée par `onUpdate`, et le résultat vaut null en cas
 * d'échec. Pour reprendre après un échec du modèle, rappeler avec le dataset devenu
 * `existing` (son ID confirmé) : il n'est pas enregistré une seconde fois.
 */
export async function registerPublication(
  registry: RegistryService,
  request: RegistrationRequest,
  onUpdate: (tx: TxKind, state: TxState) => void,
): Promise<RegistrationIds | null> {
  let datasetId: bigint | null
  if (request.dataset.kind === 'existing') {
    datasetId = request.dataset.id
  } else {
    const input = request.dataset.input
    datasetId = await runTx('dataset', onUpdate, (options) => registry.registerDataset(input, options))
  }
  if (datasetId === null) return null

  const modelInput: RegisterModelInput = { ...request.model, datasetId }
  const modelId = await runTx('model', onUpdate, (options) => registry.registerModel(modelInput, options))
  return modelId === null ? null : { datasetId, modelId }
}

async function runTx(
  tx: TxKind,
  onUpdate: (tx: TxKind, state: TxState) => void,
  send: (options: WriteOptions) => Promise<RegisterResult>,
): Promise<bigint | null> {
  let submitted: TxHash | null = null
  onUpdate(tx, { status: 'signing' })
  try {
    const { id, txHash } = await send({
      onSubmitted: (hash) => {
        submitted = hash
        onUpdate(tx, { status: 'pending', txHash: hash })
      },
    })
    onUpdate(tx, { status: 'confirmed', txHash, id })
    return id
  } catch (error) {
    onUpdate(tx, { status: 'failed', message: errorMessage(error), txHash: submitted })
    return null
  }
}

/** Message lisible d'une erreur (RegistryError et ApiError ont déjà un message en français). */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Nom du fichier de card proposé au téléchargement, ex. « iris-classifier-1.0.0.model-card.json ». */
export function cardFileName(kind: TxKind, name: string, version?: string): string {
  const slug = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '') // accents
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
  const base = [slug(name), version ? slug(version) : ''].filter(Boolean).join('-') || kind
  return `${base}.${kind}-card.json`
}

/** Card générée prête à publier : texte exact et hash attendu. */
export interface CardDraft<T> {
  card: T
  json: string
  cardHash: Bytes32Hex
}
