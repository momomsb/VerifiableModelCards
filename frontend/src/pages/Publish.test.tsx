import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockApi, type MockApi } from '../services/mockApi.ts'
import { createMockRegistry, type MockRegistry } from '../services/mockRegistry.ts'
import { DEMO_CONTENTS, MOCK_SEED } from '../services/mockSeed.ts'
import { ACCOUNT_A, createFakeEthereum } from '../test/fakeEthereum.ts'
import { Publish } from './Publish.tsx'

// Services mock recréés pour chaque test (registre de démo : dataset 1, modèles 1 à 3).
const services = vi.hoisted(() => ({ registry: null as unknown as MockRegistry, api: null as unknown as MockApi }))

vi.mock('../services/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/index.ts')>()
  return {
    ...actual,
    getRegistry: () => services.registry,
    getApi: () => services.api,
    getDemoCardHost: () => (json: string) => services.api.publishCard(json),
  }
})

beforeEach(() => {
  services.registry = createMockRegistry({ initial: MOCK_SEED.registry })
  services.api = createMockApi({ initialCards: MOCK_SEED.cards })
  // MetaMask connecté sur Sepolia, pour l'étape 4.
  window.ethereum = createFakeEthereum({ authorized: [ACCOUNT_A] })
})

afterEach(() => {
  delete window.ethereum
})

function renderPublish() {
  render(
    <MemoryRouter>
      <Publish />
    </MemoryRouter>,
  )
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const drop = (label: RegExp, content: string, name: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [new File([content], name)] } })

/** Champs obligatoires de la dataset card (schéma backend). */
function fillDatasetCard(name: string) {
  fill(/Nom du dataset/, name)
  fill(/^Source/, 'Relevés internes')
  fill(/^Méthode de collecte/, 'Capteurs')
  fill(/^Taille/, '2 lignes')
  fill(/^Licence/, 'CC0-1.0')
}

/** Champs obligatoires de la model card (schéma backend) ; le fichier de poids est pré-rempli. */
function fillModelCard(name: string, version: string) {
  fill(/Nom du modèle/, name)
  fill(/^Version/, version)
  fill(/^Type de modèle/, 'LinearRegression')
  fill(/^Framework/, 'scikit-learn')
  fill(/^Usage prévu/, 'Démonstration')
  fill(/^Métriques/, 'r2 = 0.9')
  fill(/^Licence/, 'MIT')
}

async function newDatasetStep() {
  drop(/Déposez le fichier du dataset/, 'a,b\n1,2\n', 'mesures.csv')
  await screen.findByRole('heading', { name: 'Nouveau dataset' })
  fillDatasetCard('mesures')
  click('Générer la dataset card')
  await screen.findByRole('heading', { name: 'Nouveau dataset : mesures' })
  click(/Suivant/)
}

async function existingDatasetStep() {
  drop(/Déposez le fichier du dataset/, DEMO_CONTENTS.irisData, 'iris.csv')
  await screen.findByRole('heading', { name: 'Dataset déjà enregistré : n° 1' })
  click(/Suivant/)
}

async function modelStep() {
  drop(/Déposez le fichier de poids/, 'poids du nouveau modèle', 'modele.pkl')
  await screen.findByRole('heading', { name: 'Model card' })
  fillModelCard('mesures-reg', '1.0.0')
  click('Générer la model card')
  await screen.findByRole('heading', { name: 'Modèle : mesures-reg 1.0.0' })
  click(/Suivant/)
}

async function publishAllCards() {
  for (const button of screen.getAllByRole('button', { name: /Simuler la publication/ })) fireEvent.click(button)
  await waitFor(() => expect(screen.getByRole('button', { name: /Suivant/ })).toBeEnabled())
  click(/Suivant/)
}

async function register() {
  const button = await screen.findByRole('button', { name: 'Enregistrer sur Sepolia' })
  await waitFor(() => expect(button).toBeEnabled()) // MetaMask détecté et connecté
  fireEvent.click(button)
}

describe('page Publier', () => {
  it('publie un nouveau dataset puis le modèle, et affiche les IDs', async () => {
    renderPublish()
    await newDatasetStep()
    await modelStep()

    expect(screen.getAllByRole('button', { name: /Simuler la publication/ })).toHaveLength(2)
    expect(screen.getByRole('button', { name: /Suivant/ })).toBeDisabled()
    await publishAllCards()

    expect(screen.getByText('1. Enregistrement du dataset')).toBeInTheDocument()
    await register()

    await screen.findByRole('heading', { name: /Modèle enregistré sur Sepolia/ })
    expect(screen.getByRole('link', { name: 'Dataset n° 3' })).toHaveAttribute('href', '/datasets/3')
    expect(screen.getByRole('link', { name: 'Modèle n° 4' })).toHaveAttribute('href', '/models/4')
    expect(screen.getAllByRole('link', { name: /Etherscan/ })).toHaveLength(2)

    const saved = await services.registry.getModel(4n)
    expect(saved).toMatchObject({ name: 'mesures-reg', datasetId: 3n })
    // La card enregistrée est bien celle qui a été publiée.
    // Dataset enregistré en même temps : son ID est absent de la card (lien fiable = datasetId on-chain).
    await expect(services.api.fetchCard(saved!.cardURI)).resolves.not.toContain('"dataset_id"')
  })

  it('réutilise un dataset existant : une seule transaction', async () => {
    renderPublish()
    await existingDatasetStep()

    drop(/Déposez le fichier de poids/, 'autres poids', 'm.pkl')
    await screen.findByRole('heading', { name: 'Model card' })
    expect(screen.getByText('n° 1')).toBeInTheDocument() // dataset_id pré-rempli
    fillModelCard('iris-v2', '2.0.0')
    click('Générer la model card')
    await screen.findByRole('heading', { name: 'Modèle : iris-v2 2.0.0' })
    click(/Suivant/)

    expect(screen.getAllByRole('button', { name: /Simuler la publication/ })).toHaveLength(1)
    await publishAllCards()
    expect(screen.queryByText('1. Enregistrement du dataset')).not.toBeInTheDocument()
    await register()

    await screen.findByRole('heading', { name: /Modèle enregistré/ })
    expect(screen.getByRole('link', { name: 'Dataset n° 1' })).toBeInTheDocument()
    expect(services.registry.listDatasets()).toHaveLength(2) // les 2 datasets de démo, aucun nouveau
  })

  it('refuse une card publiée qui a été modifiée', async () => {
    renderPublish()
    await existingDatasetStep()
    await modelStep()

    const uri = await services.api.publishCard('{"modifiée": true}')
    fill(/Adresse de la card publiée/, uri)
    click('Vérifier')

    expect(await screen.findByText(/Le fichier publié est différent/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Suivant/ })).toBeDisabled()
  })

  it('bloque un fichier de poids déjà enregistré', async () => {
    renderPublish()
    await existingDatasetStep()
    drop(/Déposez le fichier de poids/, DEMO_CONTENTS.irisV1Weights, 'iris.bin')

    expect(await screen.findByText(/déjà enregistré \(modèle n° 2\)/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir la fiche du modèle' })).toHaveAttribute('href', '/models/2')
    expect(screen.getByRole('button', { name: /Suivant/ })).toBeDisabled()
  })

  it('affiche un refus MetaMask puis permet de réessayer sans réenregistrer le dataset', async () => {
    renderPublish()
    await newDatasetStep()
    await modelStep()
    await publishAllCards()

    // Le dataset passe, la signature du modèle est refusée.
    const registerModel = services.registry.registerModel.bind(services.registry)
    let refused = false
    services.registry.registerModel = (input, options) => {
      if (!refused) {
        refused = true
        services.registry.rejectNextWrite()
      }
      return registerModel(input, options)
    }
    await register()

    expect(await screen.findByText('Transaction refusée dans MetaMask.')).toBeInTheDocument()
    expect(screen.getByText('Confirmé : n° 3')).toBeInTheDocument()

    click('Réessayer')
    await screen.findByRole('heading', { name: /Modèle enregistré/ })
    expect(services.registry.listDatasets()).toHaveLength(3)
  })
})
