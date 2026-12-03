import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aplicarTema, CHAVE_TEMA, iniciarTema, lerEscolhaDeTema, mudarTema, temaEfetivo } from './tema'

/** Simula o telemóvel a pedir (ou não) o modo escuro, e guarda o ouvinte para o poder disparar. */
function telemovelEscuro(escuro: boolean) {
  const ouvintes: Array<() => void> = []
  const estado = { escuro }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return estado.escuro
      },
      addEventListener: (_: string, f: () => void) => ouvintes.push(f),
      removeEventListener: () => undefined,
    })),
  )
  return {
    mudarPara(valor: boolean) {
      estado.escuro = valor
      ouvintes.forEach((f) => f())
    },
  }
}

beforeEach(() => {
  window.localStorage.clear()
  delete document.documentElement.dataset.tema
  document.head.innerHTML = '<meta name="theme-color" content="#ffffff" />'
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tema', () => {
  it('por omissão é automático', () => {
    expect(lerEscolhaDeTema()).toBe('auto')
  })

  it('ignora valores guardados que não conhece', () => {
    window.localStorage.setItem(CHAVE_TEMA, 'roxo')
    expect(lerEscolhaDeTema()).toBe('auto')
  })

  it('claro e escuro são sempre o que a pessoa escolheu, mesmo contra o telemóvel', () => {
    telemovelEscuro(true)
    expect(temaEfetivo('claro')).toBe('claro')
    telemovelEscuro(false)
    expect(temaEfetivo('escuro')).toBe('escuro')
  })

  it('automático segue o telemóvel', () => {
    telemovelEscuro(true)
    expect(temaEfetivo('auto')).toBe('escuro')
    telemovelEscuro(false)
    expect(temaEfetivo('auto')).toBe('claro')
  })

  it('aplicar põe o atributo no html e a cor da barra do telemóvel', () => {
    telemovelEscuro(false)
    aplicarTema('escuro')
    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0e1522')
    aplicarTema('claro')
    expect(document.documentElement.dataset.tema).toBe('claro')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#ffffff')
  })

  it('mudar guarda a escolha, e «automático» apaga-a', () => {
    telemovelEscuro(false)
    mudarTema('escuro')
    expect(window.localStorage.getItem(CHAVE_TEMA)).toBe('escuro')
    expect(lerEscolhaDeTema()).toBe('escuro')
    mudarTema('auto')
    expect(window.localStorage.getItem(CHAVE_TEMA)).toBeNull()
  })

  it('se o armazenamento falhar, o tema muda na mesma', () => {
    telemovelEscuro(false)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio')
    })
    expect(mudarTema('escuro')).toBe('escuro')
    expect(document.documentElement.dataset.tema).toBe('escuro')
    vi.restoreAllMocks()
  })

  it('no arranque aplica o tema e, em automático, acompanha o telemóvel', () => {
    const tel = telemovelEscuro(false)
    iniciarTema()
    expect(document.documentElement.dataset.tema).toBe('claro')
    tel.mudarPara(true)
    expect(document.documentElement.dataset.tema).toBe('escuro')
  })

  it('com escolha manual, o telemóvel a mudar não altera o tema', () => {
    const tel = telemovelEscuro(false)
    window.localStorage.setItem(CHAVE_TEMA, 'claro')
    iniciarTema()
    tel.mudarPara(true)
    expect(document.documentElement.dataset.tema).toBe('claro')
  })
})
