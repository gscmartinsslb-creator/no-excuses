import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext } from '../dados/contexto'
import Raiz from '../Raiz'
import { authFalso } from '../test/authFalso'
import { dadosFalsos } from '../test/dadosFalsos'
import { Apresentacao } from './Apresentacao'
import { apresentacaoJaVista } from './estado'

function abrirRaiz() {
  render(
    <AuthContext.Provider value={authFalso({ estado: { tipo: 'sem-sessao' } })}>
      <DadosContext.Provider value={dadosFalsos()}>
        <MemoryRouter>
          <Raiz />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
}

describe('Apresentação', () => {
  beforeEach(() => {
    localStorage.removeItem('no-excuses:apresentacao') // aqui ainda não foi vista
  })

  it('diz o que a app é e mostra a ilustração animada', () => {
    render(<Apresentacao onComecar={vi.fn()} onEntrar={vi.fn()} onExperimentar={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 1, name: /Sem desculpas/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Ilustração animada/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Como funciona' })).toBeInTheDocument()
  })

  it('não inventa números, preços nem testemunhos', () => {
    render(<Apresentacao onComecar={vi.fn()} onEntrar={vi.fn()} onExperimentar={vi.fn()} />)
    const texto = document.body.textContent ?? ''
    expect(texto).not.toMatch(/€|\d+\s*(mil|utilizadores|clientes|avalia)/i)
  })

  it('mostra o endereço escrito e «Abrir o email» aponta para ele (e só para ele)', () => {
    render(<Apresentacao onComecar={vi.fn()} onEntrar={vi.fn()} onExperimentar={vi.fn()} />)
    expect(screen.getByText('noexcuses.training.app@gmail.com')).toBeInTheDocument()
    const ligacao = screen.getByRole('link', { name: 'Abrir o email' })
    expect(ligacao).toHaveAttribute('href', expect.stringMatching(/^mailto:noexcuses\.training\.app@gmail\.com\?/))
    expect(document.body.innerHTML).not.toContain('gscmartinsslb')
  })

  it('«Copiar endereço» copia o endereço e avisa', async () => {
    const utilizador = userEvent.setup()
    render(<Apresentacao onComecar={vi.fn()} onEntrar={vi.fn()} onExperimentar={vi.fn()} />)
    await utilizador.click(screen.getByRole('button', { name: 'Copiar endereço' }))
    expect(await navigator.clipboard.readText()).toBe('noexcuses.training.app@gmail.com')
    expect(screen.getByRole('button', { name: 'Endereço copiado' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Copiado')
  })

  it('o endereço direto «#/entrar» salta a apresentação (versão anterior sempre acessível)', () => {
    window.location.hash = '#/entrar'
    abrirRaiz()
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
    window.location.hash = ''
  })

  it('à 1.ª vez a Raiz mostra a apresentação; «Começar» abre «Cria a tua conta» e guarda que já foi vista', async () => {
    abrirRaiz()
    expect(screen.getByRole('heading', { level: 1, name: /Sem desculpas/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Começar' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Cria a tua conta' })).toBeInTheDocument()
    expect(apresentacaoJaVista()).toBe(true)
  })

  it('«Entrar» abre a entrada', async () => {
    abrirRaiz()
    await userEvent.click(screen.getAllByRole('button', { name: /^(Entrar|Já tenho conta)$/ })[0]!)
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
  })

  it('depois de vista, vai direto à entrada', () => {
    localStorage.setItem('no-excuses:apresentacao', '1')
    abrirRaiz()
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
  })
})
