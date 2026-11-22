import { describe, expect, it, vi } from 'vitest'
import { sha256Text } from '../lib/hash.ts'
import { ApiError, type ApiService } from './api.ts'
import { createMockApi } from './mockApi.ts'
import { createMockRegistry } from './mockRegistry.ts'
import { DEMO_CONTENTS, DEMO_HASHES, MOCK_SEED } from './mockSeed.ts'
import type { RegistryService } from './registry.ts'
import { verifyModelFile, type VerificationStep } from './verification.ts'

/** Registre et backend de démo, sans portefeuille : sender et réseau absents. */
function setup() {
  return {
    registry: createMockRegistry({ sender: null, chainId: null, initial: MOCK_SEED.registry }),
    api: createMockApi({ initialCards: MOCK_SEED.cards }),
  }
}

const file = (content: string, name = 'poids.bin') => new File([content], name)

describe('verifyModelFile', () => {
  it('renvoie « non vérifié » pour un fichier inconnu', async () => {
    const result = await verifyModelFile(file(DEMO_CONTENTS.unknownWeights, 'x.bin'), setup())
    expect(result).toEqual({ verified: false, fileName: 'x.bin', weightsHash: DEMO_HASHES.unknownWeights })
  })

  it('vérifie un modèle publié, avec son dataset et une card intacte, sans MetaMask', async () => {
    const result = await verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), setup())
    expect(result).toMatchObject({
      verified: true,
      weightsHash: DEMO_HASHES.irisV1Weights,
      model: { id: 2n, name: 'iris-classifier', version: '1.0.0', deprecated: false },
      dataset: { id: 1n, name: 'Iris (démo)' },
      card: { status: 'valid' },
    })
  })

  it('signale un modèle déprécié', async () => {
    const result = await verifyModelFile(file(DEMO_CONTENTS.irisV09Weights), setup())
    expect(result).toMatchObject({ verified: true, model: { deprecated: true } })
  })

  it('détecte une card modifiée depuis la publication', async () => {
    const result = await verifyModelFile(file(DEMO_CONTENTS.sentimentWeights), setup())
    expect(result).toMatchObject({ verified: true, dataset: null, card: { status: 'mismatch' } })
    if (result.verified && result.card.status === 'mismatch') {
      expect(result.card.actualHash).not.toBe(DEMO_HASHES.sentimentCard)
    }
  })

  it('reste « vérifié » si la card est introuvable', async () => {
    const { registry } = setup()
    const result = await verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), {
      registry,
      api: createMockApi(), // aucune card publiée
    })
    expect(result).toMatchObject({
      verified: true,
      card: { status: 'unavailable', message: expect.stringContaining('404') },
    })
  })

  it('explique une card bloquée par le réseau ou CORS', async () => {
    const { registry, api } = setup()
    const blocked: ApiService = {
      ...api,
      fetchCard: () => Promise.reject(new ApiError('NETWORK_ERROR', 'Failed to fetch')),
    }
    const result = await verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), { registry, api: blocked })
    expect(result).toMatchObject({ card: { status: 'unavailable', message: expect.stringContaining('CORS') } })
  })

  it('compare le hash du texte exact de la card', async () => {
    const { registry, api } = setup()
    const json = MOCK_SEED.cards['mock://cards/demo-iris-1.0.0.json']!
    expect(await sha256Text(json)).toBe(DEMO_HASHES.irisV1Card)
    const withSpace: ApiService = { ...api, fetchCard: async () => `${json} ` }
    const result = await verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), { registry, api: withSpace })
    expect(result).toMatchObject({ card: { status: 'mismatch' } })
  })

  it('annonce les étapes : hachage jusqu’à 1, recherche, détails', async () => {
    const steps: VerificationStep[] = []
    await verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), { ...setup(), onStep: (s) => steps.push(s) })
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
    const fetchCard = vi.spyOn(api, 'fetchCard')
    await verifyModelFile(file(DEMO_CONTENTS.unknownWeights), { registry, api })
    expect(getModel).not.toHaveBeenCalled()
    expect(fetchCard).not.toHaveBeenCalled()
  })

  it('échoue clairement si le registre est incohérent', async () => {
    const { registry, api } = setup()
    const broken: RegistryService = { ...registry, getModel: async () => null }
    await expect(
      verifyModelFile(file(DEMO_CONTENTS.irisV1Weights), { registry: broken, api }),
    ).rejects.toMatchObject({ code: 'RPC_ERROR' })
  })

  it('propage une erreur du registre (nœud RPC injoignable)', async () => {
    const { registry, api } = setup()
    const down: RegistryService = {
      ...registry,
      verifyModel: () => Promise.reject(new Error('RPC injoignable')),
    }
    await expect(verifyModelFile(file('abc'), { registry: down, api })).rejects.toThrow('RPC injoignable')
  })
})
