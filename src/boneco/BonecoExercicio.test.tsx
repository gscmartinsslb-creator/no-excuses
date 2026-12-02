import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prefereMenosMovimento } from '../lib/movimento'
import { ANIMACOES } from './animacoes'
import { BonecoExercicio } from './BonecoExercicio'

const agachamento = ANIMACOES['agachamento-barra']!

function conteudo(container: HTMLElement): string {
  return container.querySelector('svg')?.innerHTML ?? ''
}

describe('BonecoExercicio', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.mocked(prefereMenosMovimento).mockReturnValue(true)
  })

  it('tem uma descrição para quem usa leitor de ecrã e avisa que é esquemático', () => {
    render(<BonecoExercicio animacao={agachamento} nomeDoExercicio="Agachamento com barra" />)
    expect(screen.getByRole('img', { name: 'Ilustração animada do exercício: Agachamento com barra' })).toBeInTheDocument()
    expect(screen.getByText(/não substitui um treinador/)).toBeInTheDocument()
  })

  it('quem pediu menos movimento vê o boneco parado até tocar em Reproduzir', async () => {
    vi.mocked(prefereMenosMovimento).mockReturnValue(true)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { container } = render(<BonecoExercicio animacao={agachamento} nomeDoExercicio="Agachamento" />)
    const parado = conteudo(container)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(conteudo(container)).toBe(parado)

    await user.click(screen.getByRole('button', { name: 'Reproduzir' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(conteudo(container)).not.toBe(parado)
    expect(screen.getByRole('button', { name: 'Parar' })).toBeInTheDocument()
  })

  it('anima sozinho quando não há pedido de menos movimento, e Parar pára', async () => {
    vi.mocked(prefereMenosMovimento).mockReturnValue(false)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { container } = render(<BonecoExercicio animacao={agachamento} nomeDoExercicio="Agachamento" />)
    const inicio = conteudo(container)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })
    const depois = conteudo(container)
    expect(depois).not.toBe(inicio)

    await user.click(screen.getByRole('button', { name: 'Parar' }))
    const parado = conteudo(container)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(conteudo(container)).toBe(parado)
  })

  it('escolher a vista muda o desenho e marca o botão', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { container } = render(<BonecoExercicio animacao={agachamento} nomeDoExercicio="Agachamento" />)
    const antes = conteudo(container)
    await user.click(screen.getByRole('button', { name: 'De frente' }))
    expect(screen.getByRole('button', { name: 'De frente' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'De lado' })).toHaveAttribute('aria-pressed', 'false')
    expect(conteudo(container)).not.toBe(antes)
  })

  it('o grupo de vistas tem nome', () => {
    render(<BonecoExercicio animacao={agachamento} nomeDoExercicio="Agachamento" />)
    expect(screen.getByRole('group', { name: 'Ângulo de visão' })).toBeInTheDocument()
  })
})
