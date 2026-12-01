import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Os testes nunca vão ao Have I Been Pwned: por omissão nenhuma palavra-passe está exposta.
vi.mock('../auth/verificarSenha', () => ({ verificarSenha: vi.fn(async () => false) }))

// O jsdom não implementa scrollTo; sem isto aparecem avisos falsos nos testes.
window.scrollTo = vi.fn()

afterEach(() => {
  cleanup()
})
