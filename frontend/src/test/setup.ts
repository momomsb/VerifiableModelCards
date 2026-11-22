import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Démonte les composants après chaque test (pas automatique sans `globals: true`).
afterEach(() => {
  cleanup()
})
