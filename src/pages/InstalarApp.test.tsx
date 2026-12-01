import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { iniciarCapturaDeInstalacao, reporInstalacaoParaTestes } from '../lib/instalar'
import { InstalarApp } from './InstalarApp'

/** O evento que o Chrome dispara quando a app é instalável. */
function eventoDeInstalacao(resultado: 'accepted' | 'dismissed' = 'accepted') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
  e.prompt = vi.fn(async () => {})
  e.userChoice = Promise.resolve({ outcome: resultado })
  return e
}

const ligar = () => iniciarCapturaDeInstalacao(window)
let ouvintesParaLimpar: Array<() => void> = []

beforeEach(() => {
  reporInstalacaoParaTestes()
  const adicionar = window.addEventListener.bind(window)
  vi.spyOn(window, 'addEventListener').mockImplementation(((tipo: string, fn: EventListenerOrEventListenerObject, o?: unknown) => {
    adicionar(tipo, fn, o as AddEventListenerOptions)
    if (tipo === 'beforeinstallprompt' || tipo === 'appinstalled') ouvintesParaLimpar.push(() => window.removeEventListener(tipo, fn))
  }) as typeof window.addEventListener)
})
afterEach(() => {
  ouvintesParaLimpar.forEach((l) => l())
  ouvintesParaLimpar = []
  vi.restoreAllMocks()
  Reflect.deleteProperty(window, 'matchMedia')
})

describe('InstalarApp', () => {
  it('sem o aviso do Chrome, explica onde fica a opção no menu', () => {
    ligar()
    render(<InstalarApp />)
    expect(screen.getByRole('heading', { name: 'Instalar a app' })).toBeInTheDocument()
    expect(screen.getByText(/três pontos/)).toBeInTheDocument()
    expect(screen.getByText(/separador não é anónimo/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Instalar a app' })).not.toBeInTheDocument()
  })

  it('quando o Chrome diz que é instalável, aparece o botão e o aviso do próprio Chrome é adiado', async () => {
    ligar()
    render(<InstalarApp />)
    const evento = eventoDeInstalacao()
    act(() => void window.dispatchEvent(evento))
    expect(evento.defaultPrevented).toBe(true)
    expect(await screen.findByRole('button', { name: 'Instalar a app' })).toBeInTheDocument()
    expect(screen.queryByText(/três pontos/)).not.toBeInTheDocument()
  })

  it('o aviso que chegou ANTES de o ecrã abrir também conta (é guardado desde o arranque)', async () => {
    ligar()
    act(() => void window.dispatchEvent(eventoDeInstalacao()))
    render(<InstalarApp />)
    expect(await screen.findByRole('button', { name: 'Instalar a app' })).toBeInTheDocument()
  })

  it('ao tocar, mostra a janela de instalação do Chrome', async () => {
    ligar()
    render(<InstalarApp />)
    const evento = eventoDeInstalacao()
    act(() => void window.dispatchEvent(evento))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Instalar a app' }))
    expect(evento.prompt).toHaveBeenCalledTimes(1)
  })

  it('depois de instalada, a secção desaparece', async () => {
    ligar()
    render(<InstalarApp />)
    act(() => void window.dispatchEvent(eventoDeInstalacao()))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Instalar a app' }))
    act(() => void window.dispatchEvent(new Event('appinstalled')))
    expect(screen.queryByRole('heading', { name: 'Instalar a app' })).not.toBeInTheDocument()
  })

  it('se a pessoa recusar, diz que não faz mal e explica o caminho pelo menu (o aviso só pode ser usado uma vez)', async () => {
    ligar()
    render(<InstalarApp />)
    act(() => void window.dispatchEvent(eventoDeInstalacao('dismissed')))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Instalar a app' }))
    expect(await screen.findByText(/Sem problema/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Instalar a app' })).not.toBeInTheDocument()
    expect(screen.getByText(/três pontos/)).toBeInTheDocument()
  })

  it('já aberta como app instalada (ecrã inteiro), não mostra nada', () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) })
    ligar()
    const { container } = render(<InstalarApp />)
    expect(container).toBeEmptyDOMElement()
  })
})