import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// findBy… / waitFor attendent 1 s par défaut : trop court quand toute la suite tourne en
// parallèle (un environnement jsdom par fichier), d'où des échecs aléatoires.
configure({ asyncUtilTimeout: 5000 })

// Démonte les composants après chaque test (pas automatique sans `globals: true`).
afterEach(() => {
  cleanup()
})
