import type { Bytes32Hex } from '../lib/hash.ts'
import type { DatasetCard, ModelCard } from './api.ts'
import type { Address, DatasetRecord, ModelRecord } from './registry.ts'

/*
 * Données de démonstration du mode mock (VITE_USE_MOCKS=true) : un dataset, trois modèles
 * et des fichiers fictifs pour essayer /verify sans avoir rien publié.
 *   modèle 1 : iris-classifier 0.9.0, déprécié
 *   modèle 2 : iris-classifier 1.0.0, card intacte, dataset 1, parent 1
 *   modèle 3 : sentiment-fr 1.0.0, card modifiée après publication
 * Les hash sont précalculés ; mockSeed.test.ts vérifie qu'ils correspondent aux contenus.
 */

/** Compte fictif ayant publié les données de démo. */
export const DEMO_CREATOR: Address = '0x5eed00000000000000000000000000000000c0de'

/** Contenu des fichiers fictifs (les « poids » sont du texte pour rester lisibles). */
export const DEMO_CONTENTS = {
  irisData: 'sepal_length,sepal_width,petal_length,petal_width,species\n5.1,3.5,1.4,0.2,setosa\n7.0,3.2,4.7,1.4,versicolor\n6.3,3.3,6.0,2.5,virginica\n',
  irisV09Weights: 'VerifiableModelCards démo : poids de iris-classifier 0.9.0',
  irisV1Weights: 'VerifiableModelCards démo : poids de iris-classifier 1.0.0',
  sentimentWeights: 'VerifiableModelCards démo : poids de sentiment-fr 1.0.0',
  unknownWeights: 'VerifiableModelCards démo : poids jamais publiés',
} as const

/** SHA-256 des contenus et des cards ci-dessous. */
export const DEMO_HASHES = {
  irisData: '0xa8b5bfa0d79ec439086b5c7570966a2e2cdbcdf27d3782bd2f69c1ecc1e1184f',
  irisV09Weights: '0xbe5e31d10de30571756c18ccd47de5fedd6bdd9d7a8465fb436ebfc32f1a815f',
  irisV1Weights: '0x4b0bc9aae92417dc68d49980e0af8963a5ce8d8ddd5cd51f65385d64ba5b9eaa',
  sentimentWeights: '0x585aefe3726135c1ad71066b4019de2d0563278e2e7875b21b6e436e41d16c41',
  unknownWeights: '0xe910299214e74424e8593f5e991ad4d9f6e54a30c88e3d74b598aae1f7f4e6a1',
  irisDataCard: '0xebb9ee342e3fc0e09e6c946d0e0c35e775a4e0606d7addf7e4e6b13c7e9c3878',
  irisV09Card: '0x746814f3d00741410f3bae329704e7abad0801433741107ced835fcdf05c9ce4',
  irisV1Card: '0x9137b9a3eed28d4a42c14edaf04bdc8a8308c87316fd48bef96edbe72d98dff0',
  sentimentCard: '0xc47d6b79c8302c0e8f3145cbcc46e0b8ea17c3be8d4d388548dcb520f442504d',
} as const satisfies Record<string, Bytes32Hex>

const H = DEMO_HASHES

const toJson = (card: DatasetCard | ModelCard): string => JSON.stringify(card, null, 2)

const irisDataCard: DatasetCard = {
  kind: 'dataset',
  schema_version: '1.0',
  generated_at: '2026-10-01T09:00:00.000Z',
  name: 'Iris (démo)',
  description: 'Extrait du jeu de données Iris de Fisher : mesures de fleurs et espèce.',
  license: 'CC-BY-4.0',
  source: 'UCI Machine Learning Repository',
  data_sha256: H.irisData,
}

const irisCard = (version: string, weightsHash: Bytes32Hex, generatedAt: string): ModelCard => ({
  kind: 'model',
  schema_version: '1.0',
  generated_at: generatedAt,
  name: 'iris-classifier',
  version,
  description: "Classifieur d'espèces d'iris à partir de quatre mesures.",
  license: 'MIT',
  intended_use: 'Démonstration pédagogique.',
  limitations: 'Entraîné sur 150 exemples seulement.',
  weights_sha256: weightsHash,
  dataset_id: 1,
  dataset_sha256: H.irisData,
})

const sentimentCard: ModelCard = {
  kind: 'model',
  schema_version: '1.0',
  generated_at: '2026-11-10T16:45:00.000Z',
  name: 'sentiment-fr',
  version: '1.0.0',
  description: 'Analyse de sentiment de textes en français.',
  license: 'Apache-2.0',
  intended_use: 'Avis clients.',
  limitations: 'Non évalué sur des textes médicaux ou juridiques.',
  weights_sha256: H.sentimentWeights,
  dataset_id: null,
  dataset_sha256: null,
}

/** Texte JSON exact de chaque card, tel qu'il a été haché lors de la publication. */
export const DEMO_CARD_JSON = {
  irisDataCard: toJson(irisDataCard),
  irisV09Card: toJson(irisCard('0.9.0', H.irisV09Weights, '2026-10-02T10:00:00.000Z')),
  irisV1Card: toJson(irisCard('1.0.0', H.irisV1Weights, '2026-10-20T14:30:00.000Z')),
  sentimentCard: toJson(sentimentCard),
} as const

/** Version servie de la card sentiment-fr : quelqu'un a effacé ses limitations après publication. */
const TAMPERED_SENTIMENT_CARD = toJson({ ...sentimentCard, limitations: 'Aucune limitation connue.' })

const URI = {
  irisDataCard: 'mock://cards/demo-iris-dataset.json',
  irisV09Card: 'mock://cards/demo-iris-0.9.0.json',
  irisV1Card: 'mock://cards/demo-iris-1.0.0.json',
  sentimentCard: 'mock://cards/demo-sentiment-fr-1.0.0.json',
} as const

const datasets: DatasetRecord[] = [
  {
    id: 1n,
    dataHash: H.irisData,
    cardHash: H.irisDataCard,
    cardURI: URI.irisDataCard,
    name: 'Iris (démo)',
    creator: DEMO_CREATOR,
    registeredAt: new Date('2026-10-01T09:05:00Z'),
    registrationTx: null,
  },
]

const model = (
  record: Omit<ModelRecord, 'creator' | 'registrationTx' | 'deprecated' | 'deprecationReason'> &
    Partial<Pick<ModelRecord, 'deprecated' | 'deprecationReason'>>,
): ModelRecord => ({
  creator: DEMO_CREATOR,
  registrationTx: null,
  deprecated: false,
  deprecationReason: '',
  ...record,
})

const models: ModelRecord[] = [
  model({
    id: 1n,
    weightsHash: H.irisV09Weights,
    cardHash: H.irisV09Card,
    cardURI: URI.irisV09Card,
    name: 'iris-classifier',
    version: '0.9.0',
    datasetId: 1n,
    parentId: 0n,
    registeredAt: new Date('2026-10-02T10:10:00Z'),
    deprecated: true,
    deprecationReason: 'Précision insuffisante : remplacé par la version 1.0.0.',
  }),
  model({
    id: 2n,
    weightsHash: H.irisV1Weights,
    cardHash: H.irisV1Card,
    cardURI: URI.irisV1Card,
    name: 'iris-classifier',
    version: '1.0.0',
    datasetId: 1n,
    parentId: 1n,
    registeredAt: new Date('2026-10-20T14:35:00Z'),
  }),
  model({
    id: 3n,
    weightsHash: H.sentimentWeights,
    cardHash: H.sentimentCard,
    cardURI: URI.sentimentCard,
    name: 'sentiment-fr',
    version: '1.0.0',
    datasetId: 0n,
    parentId: 0n,
    registeredAt: new Date('2026-11-10T16:50:00Z'),
  }),
]

/** État initial du registre et du backend mock. */
export const MOCK_SEED = {
  registry: { datasets, models },
  cards: {
    [URI.irisDataCard]: DEMO_CARD_JSON.irisDataCard,
    [URI.irisV09Card]: DEMO_CARD_JSON.irisV09Card,
    [URI.irisV1Card]: DEMO_CARD_JSON.irisV1Card,
    [URI.sentimentCard]: TAMPERED_SENTIMENT_CARD,
  } as Record<string, string>,
}

export interface DemoFile {
  label: string
  description: string
  file: File
}

/** Fichiers à proposer sur /verify en mode mock. */
export function createDemoFiles(): DemoFile[] {
  const file = (content: string, name: string) => new File([content], name)
  return [
    {
      label: 'Modèle publié',
      description: 'iris-classifier 1.0.0, card intacte',
      file: file(DEMO_CONTENTS.irisV1Weights, 'iris-classifier-1.0.0.bin'),
    },
    {
      label: 'Modèle déprécié',
      description: 'iris-classifier 0.9.0',
      file: file(DEMO_CONTENTS.irisV09Weights, 'iris-classifier-0.9.0.bin'),
    },
    {
      label: 'Card modifiée',
      description: 'sentiment-fr 1.0.0, card altérée après publication',
      file: file(DEMO_CONTENTS.sentimentWeights, 'sentiment-fr-1.0.0.bin'),
    },
    {
      label: 'Fichier inconnu',
      description: 'jamais publié',
      file: file(DEMO_CONTENTS.unknownWeights, 'modele-inconnu.bin'),
    },
  ]
}
