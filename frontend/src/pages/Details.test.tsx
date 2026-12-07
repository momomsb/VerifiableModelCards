import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sameText } from '../lib/i18n.ts'
import { createMockApi, type MockApi } from '../services/mockApi.ts'
import { createMockRegistry, type MockRegistry } from '../services/mockRegistry.ts'
import { DEMO_AUDITOR, DEMO_CREATOR, MOCK_SEED } from '../services/mockSeed.ts'
import { RegistryError } from '../services/registry.ts'
import { ACCOUNT_A, createFakeEthereum } from '../test/fakeEthereum.ts'
import { DatasetDetail } from './DatasetDetail.tsx'
import { ModelDetail } from './ModelDetail.tsx'

// Registre de démo : modèle 1 déprécié, modèle 2 actif (parent 1, une attestation),
// modèle 3 à la card modifiée ; datasets 1 et 2. Créateur de tout : DEMO_CREATOR.
const services = vi.hoisted(() => ({ registry: null as unknown as MockRegistry, api: null as unknown as MockApi }))

vi.mock('../services/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/index.ts')>()
  return { ...actual, getRegistry: () => services.registry, getApi: () => services.api }
})

beforeEach(() => {
  services.registry = createMockRegistry({ sender: DEMO_CREATOR, initial: MOCK_SEED.registry })
  services.api = createMockApi({ initialCards: MOCK_SEED.cards })
})

afterEach(() => {
  delete window.ethereum
})

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/models/:id" element={<ModelDetail />} />
        <Route path="/datasets/:id" element={<DatasetDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

const row = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement

describe('fiche modèle', () => {
  it('affiche le modèle, son dataset, son parent, la card et les attestations, sans MetaMask', async () => {
    renderAt('/models/2')

    expect(await screen.findByRole('heading', { level: 1, name: 'iris-classifier 1.0.0' })).toBeInTheDocument()
    expect(row('Statut')).toHaveTextContent('Actif')
    expect(row("Dataset d'entraînement")).toHaveTextContent('iris-demo (n° 1)')
    expect(row('Modèle parent')).toHaveTextContent('iris-classifier 0.9.0 (n° 1)')
    expect(row('Model card')).toHaveTextContent('Intacte')
    expect(screen.getByRole('heading', { name: 'Attestations (1)' })).toBeInTheDocument()
    expect(row('Auditeur')).toHaveTextContent(DEMO_AUDITOR.slice(0, 6))
    // Sans portefeuille : aucune proposition de dépréciation.
    expect(screen.queryByText(/Déprécier ce modèle/)).not.toBeInTheDocument()
  })

  it('met en avant un modèle déprécié et son motif', async () => {
    renderAt('/models/1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Précision insuffisante')
    expect(row('Statut')).toHaveTextContent('Déprécié')
  })

  it('signale une card modifiée après publication', async () => {
    renderAt('/models/3')
    await screen.findByRole('heading', { level: 1, name: 'sentiment-fr 1.0.0' })
    expect(row('Model card')).toHaveTextContent('Modifiée')
    expect(screen.getByText(/Aucun auditeur/)).toBeInTheDocument()
  })

  it('indique un modèle absent du registre', async () => {
    renderAt('/models/42')
    expect(await screen.findByText(/Aucun modèle n'est enregistré sous ce numéro/)).toBeInTheDocument()
  })

  it("affiche l'erreur du registre et permet de réessayer", async () => {
    const getModel = vi
      .spyOn(services.registry, 'getModel')
      .mockRejectedValueOnce(new RegistryError('RPC_ERROR', sameText('Nœud RPC injoignable.')))
    renderAt('/models/2')

    expect(await screen.findByRole('alert')).toHaveTextContent('Nœud RPC injoignable.')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'iris-classifier 1.0.0' })).toBeInTheDocument()
    expect(getModel).toHaveBeenCalled()
  })
})

describe('fiche modèle : dépréciation (démo, point 6)', () => {
  it('le créateur connecté sur Sepolia déprécie son modèle, puis la fiche affiche le motif', async () => {
    window.ethereum = createFakeEthereum({ authorized: [DEMO_CREATOR] })
    renderAt('/models/2')

    const reason = await screen.findByLabelText(/Motif de la dépréciation/)
    const submit = screen.getByRole('button', { name: 'Déprécier ce modèle' })
    expect(submit).toBeDisabled() // motif obligatoire
    fireEvent.change(reason, { target: { value: 'Biais détecté' } })
    fireEvent.click(submit)

    expect(await screen.findByRole('alert')).toHaveTextContent('Biais détecté')
    expect(row('Statut')).toHaveTextContent('Déprécié')
    expect(screen.queryByLabelText(/Motif de la dépréciation/)).not.toBeInTheDocument()
    await expect(services.registry.getModel(2n)).resolves.toMatchObject({ deprecated: true })
  })

  it("un autre compte n'a pas accès au formulaire (créateur uniquement)", async () => {
    window.ethereum = createFakeEthereum({ authorized: [ACCOUNT_A] })
    renderAt('/models/2')

    expect(await screen.findByText(/Seul le créateur de ce modèle/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Motif de la dépréciation/)).not.toBeInTheDocument()
  })

  it('un portefeuille non connecté est invité à se connecter', async () => {
    window.ethereum = createFakeEthereum()
    renderAt('/models/2')
    expect(await screen.findByText(/Connectez MetaMask pour pouvoir le déprécier/)).toBeInTheDocument()
  })

  it('affiche le refus du contrat sans recharger la fiche', async () => {
    window.ethereum = createFakeEthereum({ authorized: [DEMO_CREATOR] })
    services.registry.setSender(ACCOUNT_A) // le contrat voit un autre msg.sender
    renderAt('/models/2')

    fireEvent.change(await screen.findByLabelText(/Motif de la dépréciation/), { target: { value: 'test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Déprécier ce modèle' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('seul le créateur du modèle peut le déprécier')
    expect(row('Statut')).toHaveTextContent('Actif')
  })
})

describe('fiche dataset', () => {
  it('affiche le dataset et vérifie sa card', async () => {
    renderAt('/datasets/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'iris-demo' })).toBeInTheDocument()
    expect(row('Dataset card')).toHaveTextContent('Intacte')
    expect(row('Transaction')).toHaveTextContent('Non retrouvée')
  })

  it('indique un dataset absent du registre', async () => {
    renderAt('/datasets/9')
    expect(await screen.findByText(/Aucun dataset n'est enregistré sous ce numéro/)).toBeInTheDocument()
  })
})
