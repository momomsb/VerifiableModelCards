import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { sameText } from '../lib/i18n.ts'
import { createMockApi, type MockApi } from '../services/mockApi.ts'
import { createMockRegistry, type MockRegistry } from '../services/mockRegistry.ts'
import { MOCK_SEED } from '../services/mockSeed.ts'
import { RegistryError } from '../services/registry.ts'

// Registre de démo : modèle 1 déprécié, modèles 2 et 3 actifs.
const services = vi.hoisted(() => ({ registry: null as unknown as MockRegistry, api: null as unknown as MockApi }))

vi.mock('../services/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/index.ts')>()
  return { ...actual, getRegistry: () => services.registry, getApi: () => services.api }
})

beforeEach(() => {
  services.registry = createMockRegistry({ initial: MOCK_SEED.registry })
  services.api = createMockApi({ initialCards: MOCK_SEED.cards })
})

function renderModels() {
  render(
    <MemoryRouter initialEntries={['/models']}>
      <App />
    </MemoryRouter>,
  )
}

describe('page Modèles', () => {
  it('liste les modèles avec leur statut et un lien vers leur fiche', async () => {
    renderModels()
    const first = await screen.findByRole('link', { name: /Modèle n° 1/ })
    expect(first).toHaveAttribute('href', '/models/1')
    expect(first).toHaveTextContent('iris-classifier 0.9.0')
    expect(first).toHaveTextContent('Déprécié')
    expect(screen.getAllByRole('link', { name: /Modèle n°/ })).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'Modèles' })).toHaveAttribute('aria-current', 'page')
  })

  it('ouvre la fiche du modèle au clic', async () => {
    renderModels()
    fireEvent.click(await screen.findByRole('link', { name: /Modèle n° 1/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'iris-classifier 0.9.0' })).toBeInTheDocument()
  })

  it('indique un registre vide', async () => {
    services.registry = createMockRegistry()
    renderModels()
    expect(await screen.findByText(/Aucun modèle n'est encore enregistré/)).toBeInTheDocument()
  })

  it("affiche l'erreur du registre et permet de réessayer", async () => {
    vi.spyOn(services.registry, 'getModels').mockRejectedValueOnce(
      new RegistryError('RPC_ERROR', sameText('Nœud RPC injoignable.')),
    )
    renderModels()
    expect(await screen.findByRole('alert')).toHaveTextContent('Nœud RPC injoignable.')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('link', { name: /Modèle n° 1/ })).toBeInTheDocument()
  })
})
