import type { ApiService } from './api.ts'
import {
  NO_ID,
  type AttestationRecord,
  type DatasetRecord,
  type ModelRecord,
  type RegistryService,
} from './registry.ts'
import { checkCardIntegrity, type CardIntegrity } from './verification.ts'

/*
 * Chargement des fiches /models/:id et /datasets/:id, en lecture seule (sans MetaMask).
 * Indépendant de React : les pages appellent ces fonctions via le hook useAsync.
 */

export interface DetailDeps {
  registry: RegistryService
  api: ApiService
}

export interface ModelDetails {
  model: ModelRecord
  /** null si le dataset lié est introuvable. */
  dataset: DatasetRecord | null
  /** null si le modèle n'a pas de parent. */
  parent: ModelRecord | null
  attestations: AttestationRecord[]
  /** Résultat de la comparaison entre la card publiée et le cardHash enregistré. */
  card: CardIntegrity
}

export interface DatasetDetails {
  dataset: DatasetRecord
  card: CardIntegrity
}

/** Fiche complète d'un modèle, ou null si l'ID n'existe pas dans le registre. */
export async function loadModelDetails(id: bigint, { registry, api }: DetailDeps): Promise<ModelDetails | null> {
  const model = await registry.getModel(id)
  if (!model) return null
  const [dataset, parent, attestations, card] = await Promise.all([
    model.datasetId === NO_ID ? null : registry.getDataset(model.datasetId),
    model.parentId === NO_ID ? null : registry.getModel(model.parentId),
    registry.getAttestations(id),
    checkCardIntegrity(api, model.cardURI, model.cardHash),
  ])
  return { model, dataset, parent, attestations, card }
}

/** Fiche d'un dataset, ou null si l'ID n'existe pas dans le registre. */
export async function loadDatasetDetails(id: bigint, { registry, api }: DetailDeps): Promise<DatasetDetails | null> {
  const dataset = await registry.getDataset(id)
  if (!dataset) return null
  const card = await checkCardIntegrity(api, dataset.cardURI, dataset.cardHash)
  return { dataset, card }
}

/** true si `account` est le créateur (comparaison insensible à la casse des adresses checksum). */
export function isCreator(account: string | null, creator: string): boolean {
  return account !== null && account.toLowerCase() === creator.toLowerCase()
}
