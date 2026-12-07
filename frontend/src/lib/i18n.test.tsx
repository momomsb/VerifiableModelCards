import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { formatDate } from './format.ts'
import { LocalizedError, errorText, text } from './i18n.ts'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const heading = () => screen.getByRole('heading', { level: 1 })
const toEnglish = () => fireEvent.click(screen.getByRole('button', { name: 'English' }))

describe('choix de la langue', () => {
  beforeEach(() => localStorage.clear())

  it('passe du français à l’anglais, puis revient au français', () => {
    renderAt('/verify')
    expect(heading()).toHaveTextContent('Vérifier un fichier')
    expect(document.documentElement.lang).toBe('fr')

    toEnglish()
    expect(heading()).toHaveTextContent('Verify a file')
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveTextContent(/Home\s*Publish\s*Verify\s*Models/)
    expect(document.documentElement.lang).toBe('en')

    fireEvent.click(screen.getByRole('button', { name: 'Français' }))
    expect(heading()).toHaveTextContent('Vérifier un fichier')
    expect(document.documentElement.lang).toBe('fr')
  })

  it('retient le choix pour la prochaine visite', async () => {
    renderAt('/')
    toEnglish()
    expect(localStorage.getItem('vmc-lang')).toBe('en')

    vi.resetModules() // module rechargé, comme à l'ouverture de la page
    await import('./i18n.ts')
    expect(document.documentElement.lang).toBe('en')
  })

  it('traduit aussi une erreur déjà affichée, sans effacer la saisie', async () => {
    renderAt('/publish')
    const input = screen.getByPlaceholderText('0x…')
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Hash invalide')

    toEnglish()
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid hash')
    expect(input).toHaveValue('abc')
  })
})

describe('textes dans les deux langues', () => {
  it('errorText garde les deux versions, ou répète un message sans traduction', () => {
    expect(errorText(new LocalizedError(text('refusé', 'rejected')))).toEqual({ fr: 'refusé', en: 'rejected' })
    expect(errorText(new Error('boom'))).toEqual({ fr: 'boom', en: 'boom' })
    expect(errorText('boom')).toEqual({ fr: 'boom', en: 'boom' })
  })

  it('formate les dates selon la langue', () => {
    const date = new Date(2026, 9, 20, 16, 35)
    expect(formatDate(date, 'fr')).toContain('20 octobre 2026')
    expect(formatDate(date, 'en')).toContain('20 October 2026')
  })
})
