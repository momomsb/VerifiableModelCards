import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ACCOUNT_A,
  ACCOUNT_B,
  MAINNET_HEX,
  SEPOLIA_HEX,
  createFakeEthereum,
  providerError,
  type FakeEthereum,
} from '../test/fakeEthereum.ts'
import {
  createWalletStore,
  describeWalletError,
  firstAccount,
  getInjectedProvider,
  parseChainId,
  type WalletStore,
} from './wallet.ts'

const SEPOLIA = 11155111

let unsubscribe: (() => void) | undefined

/** Crée un store abonné et attend la fin de la lecture initiale. */
async function start(fake: FakeEthereum | null): Promise<WalletStore> {
  const store = createWalletStore(() => fake)
  unsubscribe = store.subscribe(() => {})
  await vi.waitFor(() => expect(store.getSnapshot().status).not.toBe('checking'))
  return store
}

afterEach(() => {
  unsubscribe?.()
  unsubscribe = undefined
  delete window.ethereum
})

describe('createWalletStore : détection et état initial', () => {
  it('passe en « unavailable » sans MetaMask', async () => {
    const store = await start(null)
    expect(store.getSnapshot()).toMatchObject({ status: 'unavailable', account: null })
  })

  it('renvoie « unavailable » avant même le premier abonnement', () => {
    expect(createWalletStore(() => null).getSnapshot().status).toBe('unavailable')
  })

  it("est « disconnected » si la dApp n'est pas encore autorisée, sans ouvrir MetaMask", async () => {
    const fake = createFakeEthereum({ chainId: MAINNET_HEX })
    const store = await start(fake)
    expect(store.getSnapshot()).toMatchObject({ status: 'disconnected', account: null, chainId: 1 })
    expect(fake.request).not.toHaveBeenCalledWith({ method: 'eth_requestAccounts' })
  })

  it('reprend le compte déjà autorisé', async () => {
    const store = await start(createFakeEthereum({ authorized: [ACCOUNT_A] }))
    expect(store.getSnapshot()).toMatchObject({ status: 'connected', account: ACCOUNT_A, chainId: SEPOLIA })
  })
})

describe('createWalletStore : connexion', () => {
  it('connecte via eth_requestAccounts', async () => {
    const fake = createFakeEthereum()
    const store = await start(fake)
    await store.connect()
    expect(fake.request).toHaveBeenCalledWith({ method: 'eth_requestAccounts' })
    expect(store.getSnapshot()).toMatchObject({ status: 'connected', account: ACCOUNT_A, error: null })
  })

  it('passe par « connecting » pendant la demande', async () => {
    const store = await start(createFakeEthereum())
    const pending = store.connect()
    expect(store.getSnapshot().status).toBe('connecting')
    await pending
  })

  it('affiche un message si l’utilisateur refuse', async () => {
    const fake = createFakeEthereum()
    const store = await start(fake)
    fake.failNext('eth_requestAccounts', providerError(4001))
    await store.connect()
    expect(store.getSnapshot()).toMatchObject({
      status: 'disconnected',
      error: { fr: 'Demande refusée dans MetaMask.' },
    })
  })

  it('signale une demande déjà en attente (-32002)', async () => {
    const fake = createFakeEthereum()
    const store = await start(fake)
    fake.failNext('eth_requestAccounts', providerError(-32002))
    await store.connect()
    expect(store.getSnapshot().error?.fr).toMatch(/ouvrez MetaMask/)
  })
})

describe('createWalletStore : événements MetaMask', () => {
  it('suit accountsChanged (changement puis déconnexion)', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A] })
    const store = await start(fake)

    fake.emit('accountsChanged', [ACCOUNT_B])
    expect(store.getSnapshot()).toMatchObject({ status: 'connected', account: ACCOUNT_B })

    fake.emit('accountsChanged', [])
    expect(store.getSnapshot()).toMatchObject({ status: 'disconnected', account: null })
  })

  it('suit chainChanged', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A] })
    const store = await start(fake)
    fake.emit('chainChanged', MAINNET_HEX)
    expect(store.getSnapshot().chainId).toBe(1)
  })

  it('notifie les abonnés à chaque changement', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A] })
    const store = await start(fake)
    const listener = vi.fn()
    const off = store.subscribe(listener)
    fake.emit('chainChanged', MAINNET_HEX)
    expect(listener).toHaveBeenCalled()
    off()
  })

  it('retire ses écouteurs quand le dernier abonné se désabonne', async () => {
    const fake = createFakeEthereum()
    await start(fake)
    expect(fake.listenerCount('accountsChanged')).toBe(1)
    expect(fake.listenerCount('chainChanged')).toBe(1)

    unsubscribe?.()
    unsubscribe = undefined
    expect(fake.listenerCount('accountsChanged')).toBe(0)
    expect(fake.listenerCount('chainChanged')).toBe(0)
  })
})

describe('createWalletStore : passage sur Sepolia', () => {
  it('appelle wallet_switchEthereumChain avec 0xaa36a7', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A], chainId: MAINNET_HEX })
    const store = await start(fake)
    await store.switchToSepolia()

    expect(fake.request).toHaveBeenCalledWith({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: SEPOLIA_HEX }],
    })
    expect(store.getSnapshot()).toMatchObject({ chainId: SEPOLIA, switchingNetwork: false, error: null })
  })

  it('ajoute Sepolia (wallet_addEthereumChain) si le portefeuille ne le connaît pas (4902)', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A], chainId: MAINNET_HEX, knownChains: [MAINNET_HEX] })
    const store = await start(fake)
    await store.switchToSepolia()

    expect(fake.request).toHaveBeenCalledWith({
      method: 'wallet_addEthereumChain',
      params: [expect.objectContaining({ chainId: SEPOLIA_HEX, chainName: 'Sepolia' })],
    })
    expect(store.getSnapshot().chainId).toBe(SEPOLIA)
  })

  it('reconnaît le code 4902 encapsulé par MetaMask mobile', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A], chainId: MAINNET_HEX })
    const store = await start(fake)
    fake.failNext(
      'wallet_switchEthereumChain',
      Object.assign(providerError(-32603), { data: { originalError: { code: 4902 } } }),
    )
    await store.switchToSepolia()
    expect(fake.request).toHaveBeenCalledWith(expect.objectContaining({ method: 'wallet_addEthereumChain' }))
  })

  it('reste sur le réseau courant et affiche un message si l’utilisateur refuse', async () => {
    const fake = createFakeEthereum({ authorized: [ACCOUNT_A], chainId: MAINNET_HEX })
    const store = await start(fake)
    fake.failNext('wallet_switchEthereumChain', providerError(4001))
    await store.switchToSepolia()

    expect(store.getSnapshot()).toMatchObject({
      chainId: 1,
      switchingNetwork: false,
      error: { fr: 'Demande refusée dans MetaMask.' },
    })
    expect(fake.request).not.toHaveBeenCalledWith(expect.objectContaining({ method: 'wallet_addEthereumChain' }))
  })
})

describe('utilitaires', () => {
  it('getInjectedProvider privilégie MetaMask parmi plusieurs extensions', () => {
    const metamask = createFakeEthereum()
    const other = { ...createFakeEthereum(), isMetaMask: false }
    window.ethereum = { ...other, providers: [other, metamask] }
    expect(getInjectedProvider()).toBe(metamask)
  })

  it('getInjectedProvider renvoie null sans window.ethereum', () => {
    expect(getInjectedProvider()).toBeNull()
  })

  it('parseChainId accepte l’hexadécimal et refuse le reste', () => {
    expect(parseChainId('0xaa36a7')).toBe(SEPOLIA)
    expect(parseChainId(1)).toBe(1)
    expect(parseChainId('sepolia')).toBeNull()
  })

  it('firstAccount ignore les valeurs invalides', () => {
    expect(firstAccount([ACCOUNT_A, ACCOUNT_B])).toBe(ACCOUNT_A)
    expect(firstAccount([])).toBeNull()
    expect(firstAccount(['pas-une-adresse'])).toBeNull()
    expect(firstAccount('0x')).toBeNull()
  })

  it('describeWalletError garde le message des erreurs inconnues', () => {
    expect(describeWalletError(new Error('boom'))).toEqual({ fr: 'Erreur MetaMask : boom', en: 'MetaMask error: boom' })
  })
})
