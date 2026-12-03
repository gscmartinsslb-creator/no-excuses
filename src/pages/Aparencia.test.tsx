import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { CHAVE_TEMA } from '../lib/tema'
import { Aparencia } from './Aparencia'

beforeEach(() => {
  window.localStorage.clear()
  delete document.documentElement.dataset.tema
})

describe('Aparencia', () => {
  it('começa em Automático', () => {
    render(<Aparencia />)
    expect(screen.getByRole('radio', { name: /Automático/ })).toBeChecked()
  })

  it('escolher Escuro aplica e guarda', async () => {
    render(<Aparencia />)
    await userEvent.click(screen.getByRole('radio', { name: 'Escuro' }))
    expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked()
    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(window.localStorage.getItem(CHAVE_TEMA)).toBe('escuro')
  })

  it('mostra a escolha que já estava guardada', () => {
    window.localStorage.setItem(CHAVE_TEMA, 'claro')
    render(<Aparencia />)
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()
  })

  it('voltar a Automático apaga a escolha', async () => {
    window.localStorage.setItem(CHAVE_TEMA, 'escuro')
    render(<Aparencia />)
    await userEvent.click(screen.getByRole('radio', { name: /Automático/ }))
    expect(window.localStorage.getItem(CHAVE_TEMA)).toBeNull()
  })
})
