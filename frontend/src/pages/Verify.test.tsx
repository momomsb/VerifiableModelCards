import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { DEMO_CONTENTS } from '../services/mockSeed.ts'
import { Verify } from './Verify.tsx'

// Services en mode mock avec les données de démo, sans compte ni réseau :
// la vérification ne doit jamais dépendre de MetaMask.
vi.mock('../services/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/index.ts')>()
  const { createMockRegistry } = await import('../services/mockRegistry.ts')
  const { createMockApi } = await import('../services/mockApi.ts')
  const { MOCK_SEED, createDemoFiles } = await import('../services/mockSeed.ts')
  const registry = createMockRegistry({ sender: null, chainId: null, initial: MOCK_SEED.registry })
  const api = createMockApi({ initialCards: MOCK_SEED.cards })
  return { ...actual, getRegistry: () => registry, getApi: () => api, getDemoFiles: createDemoFiles }
})

function renderVerify() {
  render(
    <MemoryRouter>
      <Verify />
    </MemoryRouter>,
  )
}

function dropFile(content: string, name: string) {
  const input = screen.getByLabelText(/Déposez le fichier du modèle ou du dataset/)
  fireEvent.change(input, { target: { files: [new File([content], name)] } })
}

const row = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement

describe('page Vérifier', () => {
  it('fonctionne sans MetaMask', () => {
    expect(window.ethereum).toBeUndefined()
    renderVerify()
    expect(screen.getByText(/MetaMask n'est pas nécessaire/)).toBeInTheDocument()
  })

  it('affiche « Vérifié » avec les détails pour un fichier publié', async () => {
    renderVerify()
    dropFile(DEMO_CONTENTS.irisV1Weights, 'iris.bin')

    expect(await screen.findByRole('heading', { name: /Vérifié/ })).toBeInTheDocument()
    expect(row('Nom')).toHaveTextContent('iris-classifier')
    expect(row('Version')).toHaveTextContent('1.0.0')
    expect(row('Créateur')).toHaveTextContent('0x5eed…c0de')
    expect(row("Date d'enregistrement")).toHaveTextContent('2026')
    expect(within(row('Dataset lié')).getByRole('link')).toHaveAttribute('href', '/datasets/1')
    expect(row('Statut')).toHaveTextContent('Actif')
    expect(row('Intégrité de la card')).toHaveTextContent('Intacte')
    expect(screen.getByRole('link', { name: 'Voir la fiche du modèle' })).toHaveAttribute('href', '/models/2')
    expect(screen.getByRole('link', { name: /Etherscan/ })).toHaveAttribute(
      'href',
      'https://sepolia.etherscan.io/address/0x5eed00000000000000000000000000000000c0de',
    )
  })

  it('affiche « Vérifié » pour un fichier de dataset publié', async () => {
    renderVerify()
    dropFile(DEMO_CONTENTS.irisData, 'iris.csv')

    expect(await screen.findByRole('heading', { name: /Vérifié/ })).toBeInTheDocument()
    expect(screen.getByText(/correspond exactement au dataset n° 1/)).toBeInTheDocument()
    expect(row('Type')).toHaveTextContent('dataset')
    expect(row('Nom')).toHaveTextContent('iris-demo')
    expect(row('Créateur')).toHaveTextContent('0x5eed…c0de')
    expect(row('Intégrité de la card')).toHaveTextContent('Intacte')
    expect(screen.getByRole('link', { name: 'Voir la fiche du dataset' })).toHaveAttribute('href', '/datasets/1')
    expect(screen.queryByText('Version', { selector: 'dt' })).not.toBeInTheDocument()
  })

  it('propose un dataset parmi les fichiers de démonstration', async () => {
    renderVerify()
    fireEvent.click(screen.getByRole('button', { name: /Dataset publié/ }))

    await screen.findByRole('heading', { name: /Vérifié/ })
    expect(row('Nom')).toHaveTextContent('iris-demo')
  })

  it('affiche « Non vérifié » et l’empreinte pour un fichier inconnu', async () => {
    renderVerify()
    dropFile('contenu modifié', 'modele.bin')

    expect(await screen.findByRole('heading', { name: /Non vérifié/ })).toBeInTheDocument()
    expect(screen.getByText(/aucun modèle ni\s+dataset enregistré/)).toBeInTheDocument()
    expect(screen.getByText(/modifié ou n'a jamais été publié/)).toBeInTheDocument()
    expect(screen.getByText(/^0x[0-9a-f]{64}$/)).toBeInTheDocument()
  })

  it('signale une card modifiée', async () => {
    renderVerify()
    fireEvent.click(screen.getByRole('button', { name: /Card modifiée/ }))

    await screen.findByRole('heading', { name: /Vérifié/ })
    expect(row('Intégrité de la card')).toHaveTextContent('Modifiée')
    expect(row('Dataset lié')).toHaveTextContent('avis-clients-fr')
  })

  it('met en avant un modèle déprécié', async () => {
    renderVerify()
    fireEvent.click(screen.getByRole('button', { name: /Modèle déprécié/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Précision insuffisante')
    expect(row('Statut')).toHaveTextContent('Déprécié')
  })

  it('montre la progression puis permet de vérifier un autre fichier', async () => {
    renderVerify()
    dropFile(DEMO_CONTENTS.unknownWeights, 'inconnu.bin')
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByLabelText(/Déposez le fichier du modèle ou du dataset/)).toBeDisabled()

    fireEvent.click(await screen.findByRole('button', { name: 'Vérifier un autre fichier' }))
    expect(screen.getByLabelText(/Déposez le fichier du modèle ou du dataset/)).toBeEnabled()
    expect(screen.queryByRole('heading', { name: /vérifié/i, level: 2 })).not.toBeInTheDocument()
  })
})
