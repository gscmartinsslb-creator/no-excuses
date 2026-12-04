import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { PlanoContext } from '../plano/contexto'
import type { Plano } from '../plano/tipos'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'

const TERCA = new Date('2026-12-01T12:00:00Z')

function abrir(o: { base?: BaseFalsa; parcial?: Partial<Dados>; plano?: Plano; inicio?: string } = {}) {
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dadosFalsos(o.parcial ?? {}, o.base ?? {})}>
        <PlanoContext.Provider value={o.plano ?? PLANO_DE_TESTE}>
          <MemoryRouter initialEntries={['/conquistas']}>
            <App hoje={TERCA} inicio={o.inicio ?? '2026-11-30'} />
          </MemoryRouter>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
}

const aguardar = () => screen.findByRole('heading', { name: 'Conquistas' })
const treino = (data: string) => ({ data, planoDia: null, exercicios: 1, series: 3 })
const ponto = (exercicioKey: string, data: string, pesoKg: number, reps = 8) => ({ exercicioKey, data, pesoKg, reps })

describe('recordes de carga', () => {
  it('sem recordes explica como se ganham', async () => {
    abrir()
    await aguardar()
    expect(screen.getByRole('heading', { name: 'Recordes de carga' })).toBeInTheDocument()
    expect(screen.getByText(/Ainda não bateste nenhum recorde/)).toBeInTheDocument()
  })

  it('um exercício feito uma só vez ainda não tem recorde', async () => {
    abrir({ base: { historico: [ponto('supino-plano', '2026-11-24', 60)] } })
    await aguardar()
    expect(screen.getByText(/Ainda não bateste nenhum recorde/)).toBeInTheDocument()
  })

  it('mostra o recorde com o nome, a carga, a anterior e a data', async () => {
    abrir({
      base: { historico: [ponto('supino-plano', '2026-11-24', 60), ponto('supino-plano', '2026-11-26', 62.5, 6)] },
    })
    await aguardar()
    const lista = screen.getByRole('list', { name: 'Recordes mais recentes' })
    const item = within(lista).getByRole('listitem')
    expect(item).toHaveTextContent('Supino plano com barra')
    expect(item).toHaveTextContent('62,5 kg × 6 · antes 60 kg · 26/11')
  })

  it('o recorde abre a medalha "Novo recorde"', async () => {
    abrir({
      base: { historico: [ponto('supino-plano', '2026-11-24', 60), ponto('supino-plano', '2026-11-26', 62.5)] },
    })
    await aguardar()
    const nome = screen.getByText('Novo recorde', { selector: '.badge-name' })
    expect(nome.closest('li')).toHaveTextContent('Conquistada')
  })

  it('usa o nome dos exercícios próprios', async () => {
    const plano: Plano = {
      ...PLANO_DE_TESTE,
      proprios: { 'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false } },
    }
    abrir({
      plano,
      base: { historico: [ponto('u:abc', '2026-11-24', 10), ponto('u:abc', '2026-11-26', 12)] },
    })
    await aguardar()
    expect(screen.getByRole('list', { name: 'Recordes mais recentes' })).toHaveTextContent('Remada no TRX')
  })

  it('só mostra os 5 mais recentes e diz quantos há', async () => {
    const historico = [
      ponto('supino-plano', '2026-11-03', 50),
      ponto('supino-plano', '2026-11-05', 52.5),
      ponto('supino-plano', '2026-11-10', 55),
      ponto('supino-plano', '2026-11-12', 57.5),
      ponto('supino-plano', '2026-11-17', 60),
      ponto('supino-plano', '2026-11-19', 62.5),
      ponto('supino-plano', '2026-11-24', 65),
    ]
    abrir({ base: { historico } })
    await aguardar()
    const itens = within(screen.getByRole('list', { name: 'Recordes mais recentes' })).getAllByRole('listitem')
    expect(itens).toHaveLength(5)
    expect(itens[0]).toHaveTextContent('65 kg')
    expect(screen.getByText(/A mostrar os 5 mais recentes, de 6 recordes/)).toBeInTheDocument()
  })

  it('se não for possível carregar as cargas, não inventa: sem secção de recordes e sem medalhas de recordes', async () => {
    abrir({ parcial: { carregarHistoricoDeCargas: async () => ({ ok: false, erro: 'Sem ligação à internet.' }) } })
    await aguardar()
    expect(screen.queryByRole('heading', { name: 'Recordes de carga' })).not.toBeInTheDocument()
    expect(screen.queryByText('Novo recorde')).not.toBeInTheDocument()
    expect(screen.getByText('Primeiro treino')).toBeInTheDocument() // o resto continua a funcionar
    expect(screen.getByText('0 de 9 conquistadas')).toBeInTheDocument()
  })
})

describe('medalhas', () => {
  it('conta quantas estão conquistadas', async () => {
    abrir({ base: { treinos: [treino('2026-12-01')] } })
    await aguardar()
    expect(screen.getByText('1 de 12 conquistadas')).toBeInTheDocument()
  })

  it('as que faltam dizem quanto falta', async () => {
    abrir({ base: { treinos: [treino('2026-11-24'), treino('2026-11-26'), treino('2026-12-01')] } })
    await aguardar()
    expect(screen.getByText('Cumpriste 10 treinos. Faltam 7 treinos.')).toBeInTheDocument()
    expect(screen.getByText('Bateste 5 recordes de carga. Faltam 5 recordes.')).toBeInTheDocument()
  })

  it('"falta 1" fica no singular', async () => {
    abrir({ base: { treinos: ['2026-11-17', '2026-11-19', '2026-11-24', '2026-11-26'].map(treino) } })
    await aguardar()
    expect(screen.getByText('Cumpriste 5 treinos. Falta 1 treino.')).toBeInTheDocument()
  })
})

describe('gráfico de treinos por semana', () => {
  it('descreve as 8 semanas em texto, para quem não vê o gráfico', async () => {
    abrir({ base: { treinos: [treino('2026-11-24'), treino('2026-11-26'), treino('2026-12-01')] }, inicio: '2026-10-05' })
    await aguardar()
    const grafico = screen.getByRole('img', { name: /Treinos por semana nas últimas 8 semanas/ })
    expect(grafico).toHaveAccessibleName(/0, 0, 0, 0, 0, 0, 2, 1 \(semana em curso\)\. Meta: 2 por semana\./)
  })

  it('diz em quantas semanas passadas cumpriste a meta', async () => {
    abrir({ base: { treinos: [treino('2026-11-24'), treino('2026-11-26'), treino('2026-12-01')] }, inicio: '2026-10-05' })
    await aguardar()
    expect(screen.getByText(/A linha tracejada é a tua meta \(2 treinos por semana\)/)).toBeInTheDocument()
    expect(screen.getByText(/Cumpriste a meta em 1 das últimas 7 semanas/)).toBeInTheDocument()
  })

  it('a semana em curso fica de fora da contagem das cumpridas', async () => {
    abrir({ base: { treinos: [treino('2026-11-30'), treino('2026-12-01')] }, inicio: '2026-10-05' }) // meta 2 cumprida já esta semana
    await aguardar()
    expect(screen.getByText(/Cumpriste a meta em 0 das últimas 7 semanas/)).toBeInTheDocument()
  })

  it('numa conta nova, as semanas antes de a conta existir não contam como falhadas', async () => {
    abrir({ base: { treinos: [treino('2026-12-01')] } }) // arranque a 2026-11-30: as 7 semanas anteriores são «antes de começares»
    await aguardar()
    expect(screen.getByRole('img', { name: /Treinos por semana/ }).getAttribute('aria-label')).toContain('(antes de começares)')
    expect(screen.queryByText(/Cumpriste a meta em/)).not.toBeInTheDocument()
  })
})
