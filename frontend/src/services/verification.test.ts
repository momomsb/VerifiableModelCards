import { describe, expect, it, vi } from 'vitest'
import { sha256Text } from '../lib/hash.ts'
import { sameText } from '../lib/i18n.ts'
import { ApiError, type ApiService } from './api.ts'
import { createMockApi } from './mockApi.ts'
import { createMockRegistry } from './mockRegistry.ts'
import { DEMO_CARD_JSON, DEMO_CONTENTS, DEMO_HASHES, MOCK_SEED } from './mockSeed.ts'
import type { RegistryService } from './registry.ts'
import { verifyFile, type VerificationStep } from './verification.ts'

/** Registre et backend de démo, sans portefeuille : sender et réseau absents. */
function setup() {
  return {
    registry: createMockRegistry({ sender: null, chainId: null, initial: MOCK_SEED.registry }),
    api: createMockApi({ initialCards: MOCK_SEED.cards }),
  }
}

const file = (content: string, name = 'poids.bin') => new File([content], name)

describe('verifyFile', () => {
  it('renvoie « non vérifié » pour un fichier inconnu', async () => {
    const result = await verifyFile(file(DEMO_CONTENTS.unknownWeights, 'x.bin'), setup())
    expect(result).toEqual({ verified: false, fileName: 'x.bin', fileHash: DEMO_HASHES.unknownWeights })
  })

  it('vérifie un modèle publié, avec son dataset et une card intacte, sans MetaMask', async () => {
    const result = await verifyFile(file(DEMO_CONTENTS.irisV1Weights), setup())
    expect(result).toMatchObject({
      verified: true,
      kind: 'model',
      fileHash: DEMO_HASHES.irisV1Weights,
      model: { id: 2n, name: 'iris-classifier', version: '1.0.0', deprecated: false },
      dataset: { id: 1n, name: 'iris-demo' },
      card: { status: 'valid' },
    })
  })

  it('reconnaît et vérifie un fichier de dataset publié, sans MetaMask', async () => {
    const result = await verifyFile(file(DEMO_CONTENTS.irisData, 'iris.csv'), setup())
    expect(result).toMatchObject({
      verified: true,
      kind: 'dataset',
      fileName: 'iris.csv',
      fileHash: DEMO_HASHES.irisData,
      dataset: { id: 1n, name: 'iris-demo' },
      card: { status: 'valid' },
    })
  })

  it('détecte une dataset card modifiée', async () => {
    const { registry, api } = setup()
    const tampered: ApiService = { ...api, fetchCard: async () => `${DEMO_CARD_JSON.irisDataCard} ` }
    const result = await verifyFile(file(DEMO_CONTENTS.irisData), { registry, api: tampered })
    expect(result).toMatchObject({ verified: true, kind: 'dataset', card: { status: 'mismatch' } })
  })

  it('cherche le hash parmi les modèles et les datasets en parallèle', async () => {
    const { registry, api } = setup()
    const verifyModel = vi.spyOn(registry, 'verifyModel')
    const datasetIdByHash = vi.spyOn(registry, 'datasetIdByHash')
    await verifyFile(file(DEMO_CONTENTS.unknownWeights), { registry, api })
    expect(verifyModel).toHaveBeenCalledWith(DEMO_HASHES.unknownWeights)
    expect(datasetIdByHash).toHaveBeenCalledWith(DEMO_HASHES.unknownWeights)
  })

  it('signale un modèle déprécié', async () => {
    const result = await verifyFile(file(DEMO_CONTENTS.irisV09Weights), setup())
    expect(result).toMatchObject({ verified: true, model: { deprecated: true } })
  })

  it('détecte une card modifiée depuis la publication', async () => {
    const result = await verifyFile(file(DEMO_CONTENTS.sentimentWeights), setup())
    expect(result).toMatchObject({ verified: true, dataset: { id: 2n, name: 'avis-clients-fr' }, card: { status: 'mismatch' } })
    if (result.verified && result.card.status === 'mismatch') {
      expect(result.card.actualHash).not.toBe(DEMO_HASHES.sentimentCard)
    }
  })

  it('reste « vérifié » si la card est introuvable', async () => {
    const { registry } = setup()
    const result = await verifyFile(file(DEMO_CONTENTS.irisV1Weights), {
      registry,
      api: createMockApi(), // aucune card publiée
    })
    expect(result).toMatchObject({
      verified: true,
      card: { status: 'unavailable', message: { fr: expect.stringContaining('404') } },
    })
  })

  it('explique une card bloquée par le réseau ou CORS', async () => {
    const { registry, api } = setup()
    const blocked: ApiService = {
      ...api,
      fetchCard: () => Promise.reject(new ApiError('NETWORK_ERROR', sameText('Failed to fetch'))),
    }
    const result = await verifyFile(file(DEMO_CONTENTS.irisV1Weights), { registry, api: blocked })
    expect(result).toMatchObject({ card: { status: 'unavailable', message: { fr: expect.stringContaining('CORS') } } })
  })

  it('compare le hash du texte exact de la card', async () => {
    const { registry, api } = setup()
    const json = MOCK_SEED.cards['mock://cards/demo-iris-1.0.0.json']!
    expect(await sha256Text(json)).toBe(DEMO_HASHES.irisV1Card)
    const withSpace: ApiService = { ...api, fetchCard: async () => `${json} ` }
    const result = await verifyFile(file(DEMO_CONTENTS.irisV1Weights), { registry, api: withSpace })
    expect(result).toMatchObject({ card: { status: 'mismatch' } })
  })

  it('annonce les étapes : hachage jusqu’à 1, recherche, détails', async () => {
    const steps: VerificationStep[] = []
    await verifyFile(file(DEMO_CONTENTS.irisV1Weights), { ...setup(), onStep: (s) => steps.push(s) })
    expect(steps).toEqual([
      { step: 'hashing', progress: 0 },
      { step: 'hashing', progress: 1 },
      { step: 'lookup' },
      { step: 'details' },
    ])
  })

  it("s'arrête après la recherche pour un fichier inconnu", async () => {
    const { registry, api } = setup()
    const getModel = vi.spyOn(registry, 'getModel')
    const getDataset = vi.spyOn(registry, 'getDataset')
    const fetchCard = vi.spyOn(api, 'fetchCard')
    await verifyFile(file(DEMO_CONTENTS.unknownWeights), { registry, api })
    expect(getModel).not.toHaveBeenCalled()
    expect(getDataset).not.toHaveBeenCalled()
    expect(fetchCard).not.toHaveBeenCalled()
  })

  it('échoue clairement si le registre est incohérent', async () => {
    const { registry, api } = setup()
    const broken: RegistryService = { ...registry, getModel: async () => null }
    await expect(
      verifyFile(file(DEMO_CONTENTS.irisV1Weights), { registry: broken, api }),
    ).rejects.toMatchObject({ code: 'RPC_ERROR' })
  })

  it('propage une erreur du registre (nœud RPC injoignable)', async () => {
    const { registry, api } = setup()
    const down: RegistryService = {
      ...registry,
      verifyModel: () => Promise.reject(new Error('RPC injoignable')),
    }
    await expect(verifyFile(file('abc'), { registry: down, api })).rejects.toThrow('RPC injoignable')
  })
})
