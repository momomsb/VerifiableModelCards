// @vitest-environment node
// (ethers lit les réponses RPC en Buffer Node, que jsdom ne reconnaît pas comme Uint8Array.)
import { JsonRpcProvider, makeError } from 'ethers'
import { describe, expect, it } from 'vitest'
import { sameText } from '../lib/i18n.ts'
import { createEthersRegistry, toRegistryError } from './ethersRegistry.ts'
import { RegistryError } from './registry.ts'

describe('toRegistryError', () => {
  it('refus de signature dans MetaMask → ACTION_REJECTED', () => {
    const error = makeError('user rejected action', 'ACTION_REJECTED', { action: 'sendTransaction', reason: 'rejected' })
    expect(toRegistryError(error)).toMatchObject({ code: 'ACTION_REJECTED' })
  })

  it('require du contrat → CONTRACT_REVERT, message en français et raison brute conservée', () => {
    const error = makeError('execution reverted', 'CALL_EXCEPTION', {
      action: 'estimateGas', data: null, reason: 'model already registered', transaction: { to: null, data: '0x' }, invocation: null, revert: null,
    })
    const converted = toRegistryError(error)
    expect(converted).toMatchObject({ code: 'CONTRACT_REVERT', reason: 'model already registered' })
    expect(converted.message).toBe('Transaction rejetée par le contrat : ce fichier de poids est déjà enregistré.')
  })

  it('erreur personnalisée AccessControl → CONTRACT_REVERT', () => {
    const error = makeError('execution reverted', 'CALL_EXCEPTION', {
      action: 'estimateGas', data: null, reason: null, transaction: { to: null, data: '0x' }, invocation: null,
      revert: { name: 'AccessControlUnauthorizedAccount', signature: 'AccessControlUnauthorizedAccount(address,bytes32)', args: [] },
    })
    expect(toRegistryError(error).message).toContain('rôle requis')
  })

  it('solde insuffisant → message explicite', () => {
    const error = makeError('insufficient funds', 'INSUFFICIENT_FUNDS', { transaction: {} })
    expect(toRegistryError(error).message).toContain('Solde insuffisant')
  })

  it('code EIP-1193 4001 (MetaMask) → ACTION_REJECTED', () => {
    expect(toRegistryError({ code: 4001, message: 'User denied' })).toMatchObject({ code: 'ACTION_REJECTED' })
  })

  it('laisse passer une RegistryError telle quelle', () => {
    const original = new RegistryError('WRONG_NETWORK', sameText('Mauvais réseau'))
    expect(toRegistryError(original)).toBe(original)
  })
})

describe('createEthersRegistry : écritures sans portefeuille', () => {
  const registry = createEthersRegistry({
    address: '0x378bfB121EE5B84c88729091c192ef9b6b27e8aD',
    readProvider: new JsonRpcProvider('http://127.0.0.1:9', 11155111, { staticNetwork: true }),
    deployBlock: 0,
    getWallet: () => null,
  })

  it('refuse sans MetaMask (NO_WALLET), avant tout appel réseau', async () => {
    await expect(registry.deprecate(1n, 'test')).rejects.toMatchObject({ code: 'NO_WALLET' })
  })

  it('IDs ≤ 0 : null / [] sans appel réseau', async () => {
    await expect(registry.getModel(0n)).resolves.toBeNull()
    await expect(registry.getDataset(0n)).resolves.toBeNull()
    await expect(registry.getAttestations(0n)).resolves.toEqual([])
  })
})

/*
 * Lecture du vrai contrat sur Sepolia (réseau requis) : désactivé par défaut.
 * PowerShell : $env:VMC_SEPOLIA="1"; npx vitest run src/services/ethersRegistry.test.ts
 */
describe.skipIf(!process.env.VMC_SEPOLIA)('createEthersRegistry : lecture du contrat déployé (Sepolia)', () => {
  const registry = createEthersRegistry({
    address: '0x378bfB121EE5B84c88729091c192ef9b6b27e8aD',
    readProvider: new JsonRpcProvider('https://sepolia.gateway.tenderly.co', 11155111, { staticNetwork: true }),
    deployBlock: 12224771,
    getWallet: () => null,
  })

  it('un hash inconnu renvoie 0n', async () => {
    await expect(registry.verifyModel(`0x${'ab'.repeat(32)}`)).resolves.toBe(0n)
    await expect(registry.datasetIdByHash(`0x${'ab'.repeat(32)}`)).resolves.toBe(0n)
  })

  it('liste les modèles par ID croissant', async () => {
    const models = await registry.getModels()
    expect(models[0]).toMatchObject({ id: 1n, name: 'iris-classifier', version: '1.0.0' })
  })

  it('un ID inexistant renvoie null / [] (revert « unknown … » intercepté)', async () => {
    await expect(registry.getModel(999_999n)).resolves.toBeNull()
    await expect(registry.getDataset(999_999n)).resolves.toBeNull()
    await expect(registry.getAttestations(999_999n)).resolves.toEqual([])
  })
}, 30_000)
