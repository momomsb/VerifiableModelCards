import { describe, expect, it } from 'vitest'
import { isCreator, loadDatasetDetails, loadModelDetails } from './details.ts'
import { createMockApi } from './mockApi.ts'
import { createMockRegistry } from './mockRegistry.ts'
import { DEMO_CREATOR, MOCK_SEED } from './mockSeed.ts'

const deps = () => ({
  registry: createMockRegistry({ initial: MOCK_SEED.registry }),
  api: createMockApi({ initialCards: MOCK_SEED.cards }),
})

describe('loadModelDetails', () => {
  it('réunit modèle, dataset, parent, attestations et intégrité de la card', async () => {
    const details = await loadModelDetails(2n, deps())
    expect(details).toMatchObject({
      model: { id: 2n, version: '1.0.0' },
      dataset: { id: 1n },
      parent: { id: 1n, version: '0.9.0' },
      card: { status: 'valid' },
    })
    expect(details?.attestations).toHaveLength(1)
  })

  it('parent null quand le modèle n’en a pas ; card modifiée détectée', async () => {
    await expect(loadModelDetails(3n, deps())).resolves.toMatchObject({ parent: null, card: { status: 'mismatch' } })
  })

  it('null pour un ID absent', async () => {
    await expect(loadModelDetails(99n, deps())).resolves.toBeNull()
  })
})

describe('loadDatasetDetails', () => {
  it('renvoie le dataset et l’intégrité de sa card, ou null', async () => {
    await expect(loadDatasetDetails(2n, deps())).resolves.toMatchObject({ dataset: { name: 'avis-clients-fr' }, card: { status: 'valid' } })
    await expect(loadDatasetDetails(9n, deps())).resolves.toBeNull()
  })
})

describe('isCreator', () => {
  it('compare les adresses sans tenir compte de la casse', () => {
    expect(isCreator(DEMO_CREATOR.toUpperCase().replace('0X', '0x'), DEMO_CREATOR)).toBe(true)
    expect(isCreator(null, DEMO_CREATOR)).toBe(false)
    expect(isCreator('0x0000000000000000000000000000000000000001', DEMO_CREATOR)).toBe(false)
  })
})
