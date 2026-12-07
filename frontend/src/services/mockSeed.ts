import type { Bytes32Hex } from '../lib/hash.ts'
import { text, type Localized } from '../lib/i18n.ts'
import type { DatasetCard, ModelCard } from './api.ts'
import type { Address, AttestationRecord, DatasetRecord, ModelRecord } from './registry.ts'

/*
 * Données de démonstration du mode mock (VITE_USE_MOCKS=true) : deux datasets, trois modèles
 * et des fichiers fictifs pour essayer /verify sans avoir rien publié.
 *   modèle 1 : iris-classifier 0.9.0, dataset 1, déprécié
 *   modèle 2 : iris-classifier 1.0.0, dataset 1, parent 1, card intacte, une attestation
 *   modèle 3 : sentiment-fr 1.0.0, dataset 2, card modifiée après publication
 * Les hash sont précalculés ; mockSeed.test.ts vérifie qu'ils correspondent aux contenus.
 */

/** Compte fictif ayant publié les données de démo. */
export const DEMO_CREATOR: Address = '0x5eed00000000000000000000000000000000c0de'

/** Contenu des fichiers fictifs (les « poids » sont du texte pour rester lisibles). */
export const DEMO_CONTENTS = {
  irisData: 'sepal_length,sepal_width,petal_length,petal_width,species\n5.1,3.5,1.4,0.2,setosa\n7.0,3.2,4.7,1.4,versicolor\n6.3,3.3,6.0,2.5,virginica\n',
  reviewsData: 'texte,sentiment\n"Livraison rapide, très satisfait",positif\n"Produit cassé à la réception",négatif\n',
  irisV09Weights: 'VerifiableModelCards démo : poids de iris-classifier 0.9.0',
  irisV1Weights: 'VerifiableModelCards démo : poids de iris-classifier 1.0.0',
  sentimentWeights: 'VerifiableModelCards démo : poids de sentiment-fr 1.0.0',
  unknownWeights: 'VerifiableModelCards démo : poids jamais publiés',
} as const

/** SHA-256 des contenus et des cards ci-dessous. */
export const DEMO_HASHES = {
  irisData: '0xa8b5bfa0d79ec439086b5c7570966a2e2cdbcdf27d3782bd2f69c1ecc1e1184f',
  reviewsData: '0x51e9fdb10bf5af1cda6cb562eed9869e5a594bf6868a68efb436a504573ad240',
  irisV09Weights: '0xbe5e31d10de30571756c18ccd47de5fedd6bdd9d7a8465fb436ebfc32f1a815f',
  irisV1Weights: '0x4b0bc9aae92417dc68d49980e0af8963a5ce8d8ddd5cd51f65385d64ba5b9eaa',
  sentimentWeights: '0x585aefe3726135c1ad71066b4019de2d0563278e2e7875b21b6e436e41d16c41',
  unknownWeights: '0xe910299214e74424e8593f5e991ad4d9f6e54a30c88e3d74b598aae1f7f4e6a1',
  irisDataCard: '0x658b9b9b610df9a7568b42c01db8920badd9646521d80e13fa37216b2ba9ee81',
  reviewsDataCard: '0x8f6ffeec63e34057a019be25280b44f500a83c4f518ae3724dbfd67441f1f879',
  irisV09Card: '0x472854f4edc5b3220ef1fb9308901299b2acdf217799ab12377f03f8e7fbb661',
  irisV1Card: '0xae5faaf2fee56c7b777bbfe7cec912a973891ef22a0e577a645e769c9334c605',
  sentimentCard: '0xdda65e15510e3af247db2de9f05cef3c4537c77c14519666057334a41f8af6ef',
} as const satisfies Record<string, Bytes32Hex>

const H = DEMO_HASHES

const toJson = (card: DatasetCard | ModelCard): string => JSON.stringify(card, null, 2)

const irisDataCard: DatasetCard = {
  schema_version: '1.0',
  name: 'iris-demo',
  source: 'UCI Machine Learning Repository',
  collection_method: 'Mesures manuelles publiées par R.A. Fisher (1936).',
  size: '3 lignes, 5 colonnes (extrait)',
  license: 'CC-BY-4.0',
  data_sha256: H.irisData,
}

const reviewsDataCard: DatasetCard = {
  schema_version: '1.0',
  name: 'avis-clients-fr',
  source: 'Avis clients fictifs (démo)',
  collection_method: 'Avis rédigés à la main pour la démonstration.',
  size: '2 lignes, 2 colonnes',
  license: 'CC0-1.0',
  data_sha256: H.reviewsData,
}

const irisCard = (version: string, weightsHash: Bytes32Hex, accuracy: number): ModelCard => ({
  schema_version: '1.0',
  name: 'iris-classifier',
  version,
  intended_use: 'Démonstration pédagogique.',
  model: { type: 'RandomForestClassifier', framework: 'scikit-learn', weights_file: 'model.pkl', weights_sha256: weightsHash },
  training_data: { dataset_id: 1, dataset_sha256: H.irisData },
  metrics: [{ name: 'accuracy', value: accuracy, test_set: 'iris_test' }],
  limitations: 'Entraîné sur 150 exemples seulement.',
  license: 'MIT',
})

const sentimentCard: ModelCard = {
  schema_version: '1.0',
  name: 'sentiment-fr',
  version: '1.0.0',
  intended_use: 'Analyse de sentiment d’avis clients en français.',
  model: { type: 'LogisticRegression', framework: 'scikit-learn', weights_file: 'sentiment.pkl', weights_sha256: H.sentimentWeights },
  training_data: { dataset_id: 2, dataset_sha256: H.reviewsData },
  metrics: [{ name: 'f1', value: 0.81 }],
  limitations: 'Non évalué sur des textes médicaux ou juridiques.',
  license: 'Apache-2.0',
}

/** Texte JSON exact de chaque card, tel qu'il a été haché lors de la publication. */
export const DEMO_CARD_JSON = {
  irisDataCard: toJson(irisDataCard),
  reviewsDataCard: toJson(reviewsDataCard),
  irisV09Card: toJson(irisCard('0.9.0', H.irisV09Weights, 0.88)),
  irisV1Card: toJson(irisCard('1.0.0', H.irisV1Weights, 0.95)),
  sentimentCard: toJson(sentimentCard),
} as const

/** Version servie de la card sentiment-fr : quelqu'un a effacé ses limitations après publication. */
const TAMPERED_SENTIMENT_CARD = toJson({ ...sentimentCard, limitations: 'Aucune limitation connue.' })

const URI = {
  irisDataCard: 'mock://cards/demo-iris-dataset.json',
  reviewsDataCard: 'mock://cards/demo-avis-clients-fr.json',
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
    name: 'iris-demo',
    creator: DEMO_CREATOR,
    registeredAt: new Date('2026-10-01T09:05:00Z'),
    registrationTx: null,
  },
  {
    id: 2n,
    dataHash: H.reviewsData,
    cardHash: H.reviewsDataCard,
    cardURI: URI.reviewsDataCard,
    name: 'avis-clients-fr',
    creator: DEMO_CREATOR,
    registeredAt: new Date('2026-11-10T16:40:00Z'),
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
    datasetId: 2n,
    parentId: 0n,
    registeredAt: new Date('2026-11-10T16:50:00Z'),
  }),
]

/** Compte auditeur fictif (rôle AUDITOR_ROLE). */
export const DEMO_AUDITOR: Address = '0xa0d170000000000000000000000000000000a0d1'

const attestations: (AttestationRecord & { modelId: bigint })[] = [
  {
    modelId: 2n,
    auditor: DEMO_AUDITOR,
    reportHash: H.irisV1Card,
    reportURI: 'https://example.org/audits/iris-classifier-1.0.0.pdf',
    attestedAt: new Date('2026-10-25T11:00:00Z'),
  },
]

/** État initial du registre et du backend mock. */
export const MOCK_SEED = {
  registry: { datasets, models, attestations },
  cards: {
    [URI.irisDataCard]: DEMO_CARD_JSON.irisDataCard,
    [URI.reviewsDataCard]: DEMO_CARD_JSON.reviewsDataCard,
    [URI.irisV09Card]: DEMO_CARD_JSON.irisV09Card,
    [URI.irisV1Card]: DEMO_CARD_JSON.irisV1Card,
    [URI.sentimentCard]: TAMPERED_SENTIMENT_CARD,
  } as Record<string, string>,
}

export interface DemoFile {
  label: Localized
  description: Localized
  file: File
}

/** Fichiers à proposer sur /verify en mode mock. */
export function createDemoFiles(): DemoFile[] {
  const file = (content: string, name: string) => new File([content], name)
  return [
    {
      label: text('Modèle publié', 'Published model'),
      description: text('iris-classifier 1.0.0, card intacte', 'iris-classifier 1.0.0, card intact'),
      file: file(DEMO_CONTENTS.irisV1Weights, 'iris-classifier-1.0.0.bin'),
    },
    {
      label: text('Modèle déprécié', 'Deprecated model'),
      description: text('iris-classifier 0.9.0', 'iris-classifier 0.9.0'),
      file: file(DEMO_CONTENTS.irisV09Weights, 'iris-classifier-0.9.0.bin'),
    },
    {
      label: text('Card modifiée', 'Modified card'),
      description: text('sentiment-fr 1.0.0, card altérée après publication', 'sentiment-fr 1.0.0, card altered after publication'),
      file: file(DEMO_CONTENTS.sentimentWeights, 'sentiment-fr-1.0.0.bin'),
    },
    {
      label: text('Dataset publié', 'Published dataset'),
      description: text('iris-demo, card intacte', 'iris-demo, card intact'),
      file: file(DEMO_CONTENTS.irisData, 'iris-demo.csv'),
    },
    {
      label: text('Fichier inconnu', 'Unknown file'),
      description: text('jamais publié', 'never published'),
      file: file(DEMO_CONTENTS.unknownWeights, 'modele-inconnu.bin'),
    },
  ]
}
