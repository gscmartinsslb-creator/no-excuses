import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// O jsdom não implementa scrollTo; sem isto aparecem avisos falsos nos testes.
window.scrollTo = vi.fn()

afterEach(() => {
  cleanup()
})
