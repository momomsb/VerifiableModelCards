import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const heading = () => screen.getByRole('heading', { level: 1 })

describe('App : accueil', () => {
  it('présente le projet et propose de publier ou vérifier', () => {
    renderAt('/')
    expect(heading()).toHaveTextContent('VerifiableModelCards')
    expect(screen.getByRole('link', { name: 'Publier un modèle' })).toHaveAttribute('href', '/publish')
    expect(screen.getByRole('link', { name: 'Vérifier un fichier' })).toHaveAttribute('href', '/verify')
  })

  it('mène à la page de publication', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('link', { name: 'Publier un modèle' }))
    expect(heading()).toHaveTextContent('Publier un modèle')
  })

  it('mène à la page de vérification', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('link', { name: 'Vérifier un fichier' }))
    expect(heading()).toHaveTextContent('Vérifier un fichier')
  })
})

describe('App : barre de navigation', () => {
  it('contient Accueil, Publier et Vérifier', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(nav).toHaveTextContent(/Accueil\s*Publier\s*Vérifier/)
  })

  it.each([
    ['/', 'Accueil'],
    ['/publish', 'Publier'],
    ['/verify', 'Vérifier'],
  ])('marque le lien actif sur %s', (path, label) => {
    renderAt(path)
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page')
    expect(screen.getAllByRole('link', { current: 'page' })).toHaveLength(1)
  })
})

describe('App : routes', () => {
  it.each([
    ['/publish', 'Publier un modèle'],
    ['/verify', 'Vérifier un fichier'],
    ['/models/3', 'Modèle n° 3'],
    ['/datasets/12', 'Dataset n° 12'],
    ['/inconnue', 'Page introuvable'],
  ])('%s affiche « %s »', (path, title) => {
    renderAt(path)
    expect(heading()).toHaveTextContent(title)
  })

  it.each(['/models/0', '/models/abc', '/datasets/-1', '/datasets/1.5'])(
    '%s signale un identifiant invalide',
    (path) => {
      renderAt(path)
      expect(heading()).toHaveTextContent('Identifiant invalide')
    },
  )
})
