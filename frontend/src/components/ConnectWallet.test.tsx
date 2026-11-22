import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ACCOUNT_A,
  ACCOUNT_B,
  MAINNET_HEX,
  SEPOLIA_HEX,
  createFakeEthereum,
  providerError,
  type FakeEthereumOptions,
} from '../test/fakeEthereum.ts'
import { ConnectWallet } from './ConnectWallet.tsx'

function installMetaMask(options?: FakeEthereumOptions) {
  const fake = createFakeEthereum(options)
  window.ethereum = fake
  return fake
}

afterEach(() => {
  delete window.ethereum
})

describe('ConnectWallet', () => {
  it('propose d’installer MetaMask s’il est absent', () => {
    render(<ConnectWallet />)
    const link = screen.getByRole('link', { name: 'Installer MetaMask' })
    expect(link).toHaveAttribute('href', 'https://metamask.io/download/')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('connecte MetaMask et affiche l’adresse abrégée', async () => {
    installMetaMask()
    render(<ConnectWallet />)

    fireEvent.click(await screen.findByRole('button', { name: 'Connecter MetaMask' }))

    const address = await screen.findByRole('link', { name: '0x1234…5678' })
    expect(address).toHaveAttribute('title', ACCOUNT_A)
    expect(address).toHaveAttribute('href', `https://sepolia.etherscan.io/address/${ACCOUNT_A}`)
    expect(screen.getByText('Sepolia')).toBeInTheDocument()
  })

  it('affiche directement le compte déjà autorisé', async () => {
    installMetaMask({ authorized: [ACCOUNT_A] })
    render(<ConnectWallet />)
    expect(await screen.findByRole('link', { name: '0x1234…5678' })).toBeInTheDocument()
  })

  it('affiche l’erreur si la connexion est refusée', async () => {
    const fake = installMetaMask()
    fake.failNext('eth_requestAccounts', providerError(4001))
    render(<ConnectWallet />)

    fireEvent.click(await screen.findByRole('button', { name: 'Connecter MetaMask' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Demande refusée dans MetaMask.')
    expect(screen.getByRole('button', { name: 'Connecter MetaMask' })).toBeEnabled()
  })

  it('détecte le mauvais réseau et bascule sur Sepolia', async () => {
    const fake = installMetaMask({ authorized: [ACCOUNT_A], chainId: MAINNET_HEX })
    render(<ConnectWallet />)

    expect(await screen.findByText('Mauvais réseau')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Passer sur Sepolia' }))

    expect(await screen.findByText('Sepolia')).toBeInTheDocument()
    expect(screen.queryByText('Mauvais réseau')).not.toBeInTheDocument()
    expect(fake.request).toHaveBeenCalledWith({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: SEPOLIA_HEX }],
    })
  })

  it('réagit à accountsChanged et chainChanged', async () => {
    const fake = installMetaMask({ authorized: [ACCOUNT_A] })
    render(<ConnectWallet />)
    await screen.findByRole('link', { name: '0x1234…5678' })

    act(() => fake.emit('accountsChanged', [ACCOUNT_B]))
    expect(screen.getByRole('link', { name: '0xabcd…0001' })).toBeInTheDocument()

    act(() => fake.emit('chainChanged', MAINNET_HEX))
    expect(screen.getByRole('button', { name: 'Passer sur Sepolia' })).toBeInTheDocument()

    act(() => fake.emit('accountsChanged', []))
    expect(screen.getByRole('button', { name: 'Connecter MetaMask' })).toBeInTheDocument()
  })
})
