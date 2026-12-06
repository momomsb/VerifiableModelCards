import { describe, expect, it, vi } from 'vitest'
import { isBytes32Hex, type Bytes32Hex } from '../lib/hash.ts'
import { MOCK_ACCOUNT, MOCK_REVERT, createMockRegistry } from './mockRegistry.ts'
import { ZERO_HASH, type Address, type DatasetRecord, type RegisterModelInput } from './registry.ts'

const h = (digit: string) => `0x${digit.repeat(64)}` as Bytes32Hex
const OTHER_ACCOUNT: Address = '0xb0b0000000000000000000000000000000000002'
const NOW = new Date('2026-11-22T10:00:00Z')

const dataset = (dataHash = h('d')) => ({
  dataHash,
  cardHash: h('c'),
  cardURI: 'mock://cards/1.json',
  name: 'Iris',
})

/** Dataset n° 1 déjà présent : le contrat exige un dataset existant pour enregistrer un modèle. */
const EXISTING_DATASET: DatasetRecord = {
  id: 1n,
  ...dataset(h('f')),
  creator: MOCK_ACCOUNT,
  registeredAt: NOW,
  registrationTx: null,
}

function setup(withDataset = false) {
  return createMockRegistry({ now: () => NOW, initial: withDataset ? { datasets: [EXISTING_DATASET] } : undefined })
}

const model = (overrides: Partial<RegisterModelInput> = {}): RegisterModelInput => ({
  weightsHash: h('a'),
  cardHash: h('b'),
  cardURI: 'mock://cards/2.json',
  name: 'iris-classifier',
  version: '1.0.0',
  datasetId: 1n,
  ...overrides,
})

describe('createMockRegistry : datasets', () => {
  it('attribue des IDs à partir de 1 et enregistre msg.sender et la date', async () => {
    const registry = setup()
    const first = await registry.registerDataset(dataset(h('1')))
    const second = await registry.registerDataset(dataset(h('2')))

    expect(first.id).toBe(1n)
    expect(second.id).toBe(2n)
    expect(isBytes32Hex(first.txHash)).toBe(true)
    await expect(registry.getDataset(1n)).resolves.toEqual({
      id: 1n,
      ...dataset(h('1')),
      creator: MOCK_ACCOUNT,
      registeredAt: NOW,
      registrationTx: first.txHash,
    })
    await expect(registry.datasetIdByHash(h('2'))).resolves.toBe(2n)
  })

  it('renvoie null / 0n pour un dataset absent', async () => {
    const registry = setup()
    await expect(registry.getDataset(1n)).resolves.toBeNull()
    await expect(registry.getDataset(0n)).resolves.toBeNull()
    await expect(registry.datasetIdByHash(h('d'))).resolves.toBe(0n)
  })

  it('revert si le hash de données est déjà enregistré', async () => {
    const registry = setup()
    await registry.registerDataset(dataset())
    await expect(registry.registerDataset(dataset())).rejects.toMatchObject({
      code: 'CONTRACT_REVERT',
      reason: MOCK_REVERT.datasetAlreadyRegistered,
    })
  })

  it('revert pour un hash nul', async () => {
    await expect(setup().registerDataset(dataset(ZERO_HASH))).rejects.toMatchObject({
      code: 'CONTRACT_REVERT',
      reason: MOCK_REVERT.zeroHash,
    })
  })

  it('refuse un hash mal formé avant tout appel (INVALID_INPUT)', async () => {
    const bad = dataset(`0x${'A'.repeat(64)}`)
    await expect(setup().registerDataset(bad)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
  })
})

describe('createMockRegistry : modèles', () => {
  it('enregistre un modèle lié à un dataset et le retrouve par son hash', async () => {
    const registry = setup()
    const { id: datasetId } = await registry.registerDataset(dataset())
    const { id, txHash } = await registry.registerModel(model({ datasetId }))

    expect(id).toBe(1n)
    await expect(registry.verifyModel(h('a'))).resolves.toBe(1n)
    await expect(registry.getModel(1n)).resolves.toMatchObject({
      datasetId: 1n,
      parentId: 0n,
      creator: MOCK_ACCOUNT,
      registeredAt: NOW,
      registrationTx: txHash,
      deprecated: false,
      deprecationReason: '',
    })
  })

  it('verifyModel renvoie 0n pour un hash inconnu', async () => {
    await expect(setup(true).verifyModel(h('f'))).resolves.toBe(0n)
  })

  it('revert si les poids sont déjà enregistrés', async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    await expect(registry.registerModel(model({ version: '2.0.0' }))).rejects.toMatchObject({
      code: 'CONTRACT_REVERT',
      reason: MOCK_REVERT.modelAlreadyRegistered,
    })
  })

  it('revert si le dataset ou le parent est inexistant', async () => {
    const registry = setup(true)
    await expect(registry.registerModel(model({ datasetId: 7n }))).rejects.toMatchObject({
      reason: MOCK_REVERT.datasetNotFound,
    })
    await expect(registry.registerModel(model({ parentId: 7n }))).rejects.toMatchObject({
      reason: MOCK_REVERT.parentNotFound,
    })
  })

  it('accepte un parent existant', async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    const child = await registry.registerModel(model({ weightsHash: h('e'), parentId: 1n }))
    await expect(registry.getModel(child.id)).resolves.toMatchObject({ parentId: 1n })
  })

  it('le second de deux enregistrements concurrents du même hash revert', async () => {
    const registry = setup(true)
    const results = await Promise.allSettled([
      registry.registerModel(model()),
      registry.registerModel(model()),
    ])
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
  })
})

describe('createMockRegistry : dépréciation', () => {
  it('le créateur peut déprécier son modèle, une seule fois', async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    await registry.deprecate(1n, 'biais détecté')

    await expect(registry.getModel(1n)).resolves.toMatchObject({
      deprecated: true,
      deprecationReason: 'biais détecté',
    })
    await expect(registry.deprecate(1n, 'encore')).rejects.toMatchObject({
      reason: MOCK_REVERT.alreadyDeprecated,
    })
  })

  it("revert si msg.sender n'est pas le créateur", async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    registry.setSender(OTHER_ACCOUNT)
    await expect(registry.deprecate(1n, 'raison')).rejects.toMatchObject({
      code: 'CONTRACT_REVERT',
      reason: MOCK_REVERT.notCreator,
    })
  })

  it('compare les adresses sans tenir compte de la casse (checksum)', async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    registry.setSender(MOCK_ACCOUNT.toUpperCase().replace('0X', '0x') as Address)
    await expect(registry.deprecate(1n, 'raison')).resolves.toHaveProperty('txHash')
  })

  it('revert pour un modèle inexistant', async () => {
    await expect(setup(true).deprecate(3n, 'raison')).rejects.toMatchObject({
      reason: MOCK_REVERT.modelNotFound,
    })
  })
})

describe('createMockRegistry : portefeuille et transactions', () => {
  it('échoue avec NO_WALLET sans compte connecté, mais les lectures fonctionnent', async () => {
    const registry = createMockRegistry({ sender: null })
    await expect(registry.registerModel(model())).rejects.toMatchObject({ code: 'NO_WALLET' })
    await expect(registry.verifyModel(h('a'))).resolves.toBe(0n)
  })

  it('échoue avec WRONG_NETWORK hors Sepolia', async () => {
    const registry = setup(true)
    registry.setChainId(1)
    await expect(registry.registerModel(model())).rejects.toMatchObject({ code: 'WRONG_NETWORK' })
    registry.setChainId(11155111)
    await expect(registry.registerModel(model())).resolves.toMatchObject({ id: 1n })
  })

  it('simule un refus de signature sur la prochaine écriture seulement', async () => {
    const registry = setup(true)
    registry.rejectNextWrite()
    await expect(registry.registerModel(model())).rejects.toMatchObject({ code: 'ACTION_REJECTED' })
    await expect(registry.registerModel(model())).resolves.toMatchObject({ id: 1n })
  })

  it('appelle onSubmitted avec le hash de transaction, sauf en cas de revert', async () => {
    const registry = setup(true)
    const onSubmitted = vi.fn()

    const { txHash } = await registry.registerModel(model(), { onSubmitted })
    expect(onSubmitted).toHaveBeenCalledExactlyOnceWith(txHash)

    onSubmitted.mockClear()
    await expect(registry.registerModel(model(), { onSubmitted })).rejects.toThrow()
    expect(onSubmitted).not.toHaveBeenCalled()
  })

  it('renvoie des copies : modifier un résultat ne change pas le registre', async () => {
    const registry = setup(true)
    await registry.registerModel(model())
    const record = await registry.getModel(1n)
    record!.name = 'modifié'
    await expect(registry.getModel(1n)).resolves.toMatchObject({ name: 'iris-classifier' })
  })
})
