import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// Os testes nunca vão ao Have I Been Pwned: por omissão nenhuma palavra-passe está exposta.
vi.mock('../auth/verificarSenha', () => ({ verificarSenha: vi.fn(async () => false) }))

// Os testes não correm animações: o boneco começa parado (os testes dele pedem movimento quando precisam).
vi.mock('../lib/movimento', () => ({ prefereMenosMovimento: vi.fn(() => true) }))

// O jsdom não implementa scrollTo; sem isto aparecem avisos falsos nos testes.
window.scrollTo = vi.fn()

// A visita guiada só aparece quando ainda não foi vista: nos testes já foi, para não tapar os ecrãs.
// Os testes da própria visita limpam isto.
beforeEach(() => {
  localStorage.setItem('no-excuses:visita-guiada', '1')
  // Idem para a página de apresentação (antes de entrar): os testes dela limpam isto.
  localStorage.setItem('no-excuses:apresentacao', '1')
})

afterEach(() => {
  cleanup()
})
