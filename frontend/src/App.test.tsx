import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('affiche le titre de la dApp', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'VerifiableModelCards' })).toBeInTheDocument()
  })
})
