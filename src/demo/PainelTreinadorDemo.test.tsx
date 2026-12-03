import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PainelTreinadorDemo } from './PainelTreinadorDemo'

const HOJE = '2026-12-02'

function abrir(onSair = vi.fn()) {
  render(<PainelTreinadorDemo onSair={onSair} hoje={HOJE} />)
  return onSair
}

describe('Demonstração do painel do treinador', () => {
  it('avisa que os dados são inventados e lista os 6 alunos', () => {
    abrir()
    expect(screen.getByRole('note')).toHaveTextContent('dados inventados')
    expect(screen.getByRole('heading', { level: 1, name: 'Os teus alunos' })).toBeInTheDocument()
    const lista = screen.getByRole('table', { name: /alunos/i })
    expect(within(lista).getAllByRole('button')).toHaveLength(6)
    expect(document.body.textContent).not.toMatch(/@|gscmartinsslb/)
  })

  it('o filtro «Precisam de atenção» esconde quem está em dia', async () => {
    const utilizador = userEvent.setup()
    abrir()
    await utilizador.click(screen.getByRole('button', { name: 'Precisam de atenção' }))
    const lista = screen.getByRole('table', { name: /alunos/i })
    expect(within(lista).getByRole('button', { name: 'Rui Fontes' })).toBeInTheDocument()
    expect(within(lista).queryByRole('button', { name: 'Marta Sousa' })).not.toBeInTheDocument()
  })

  it('abre um aluno, percorre as secções e volta à lista', async () => {
    const utilizador = userEvent.setup()
    abrir()
    await utilizador.click(screen.getByRole('button', { name: 'Rui Fontes' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Rui Fontes' })).toBeInTheDocument()
    expect(screen.getByText(/Para estudar/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Avisos sobre o aluno' })).toBeInTheDocument()

    await utilizador.click(screen.getByRole('button', { name: 'Treinos' }))
    expect(screen.getByRole('table', { name: 'Últimos treinos registados' })).toBeInTheDocument()

    await utilizador.click(screen.getByRole('button', { name: 'Força' }))
    expect(screen.getByRole('combobox', { name: 'Exercício' })).toBeInTheDocument()

    await utilizador.click(screen.getByRole('button', { name: 'Corpo e sono' }))
    expect(screen.getByRole('table', { name: /sono, energia, humor/i })).toBeInTheDocument()

    await utilizador.click(screen.getByRole('button', { name: 'Comida' }))
    expect(screen.getByRole('table', { name: /calorias e proteína/i })).toBeInTheDocument()

    await utilizador.click(screen.getByRole('button', { name: /Voltar aos alunos/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Os teus alunos' })).toBeInTheDocument()
  })

  it('«Sair da demonstração» chama onSair', async () => {
    const utilizador = userEvent.setup()
    const onSair = abrir()
    await utilizador.click(screen.getByRole('button', { name: 'Sair da demonstração' }))
    expect(onSair).toHaveBeenCalledOnce()
  })

  it('trocar de exercício na Força muda a tabela', async () => {
    const utilizador = userEvent.setup()
    abrir()
    await utilizador.click(screen.getByRole('button', { name: 'Marta Sousa' }))
    await utilizador.click(screen.getByRole('button', { name: 'Força' }))
    const escolha = screen.getByRole('combobox', { name: 'Exercício' })
    await utilizador.selectOptions(escolha, 'agachamento-barra')
    expect(screen.getByRole('table', { name: /Agachamento com barra/ })).toBeInTheDocument()
  })
})
