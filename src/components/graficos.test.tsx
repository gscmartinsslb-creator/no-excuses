import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { caminhoDaMeta, GraficoSemanas } from './GraficoSemanas'
import { ProgressChart } from './ProgressChart'

const pontos = [
  { data: '2026-11-10', valor: 60 },
  { data: '2026-11-17', valor: 62.5, recorde: true },
  { data: '2026-11-24', valor: 62.5 },
]

describe('ProgressChart', () => {
  it('com menos de 2 pontos não desenha nada', () => {
    const { container } = render(<ProgressChart pontos={[{ data: '2026-11-10', valor: 60 }]} unidade="kg" descricao="x" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('tem descrição acessível e legenda visível', () => {
    render(<ProgressChart pontos={pontos} unidade="kg" descricao="Carga: de 60 kg para 62,5 kg em 3 treinos." />)
    expect(screen.getByRole('img', { name: /Carga: de 60 kg para 62,5 kg/ })).toBeInTheDocument()
    expect(screen.getByText(/Os pontos laranja são recordes/)).toBeInTheDocument()
  })

  it('mostra o valor mais alto, o mais baixo e as datas das pontas (com vírgula decimal)', () => {
    const { container } = render(<ProgressChart pontos={pontos} unidade="kg" descricao="d" />)
    const textos = [...container.querySelectorAll('svg text')].map((t) => t.textContent)
    expect(textos).toEqual(['62,5 kg', '60 kg', '10/11', '24/11'])
  })

  it('sem variação, mostra um só valor e a linha a meio (nunca divide por zero)', () => {
    const { container } = render(
      <ProgressChart
        pontos={[
          { data: '2026-11-10', valor: 60 },
          { data: '2026-11-17', valor: 60 },
        ]}
        unidade="kg"
        descricao="d"
      />,
    )
    const textos = [...container.querySelectorAll('svg text')].map((t) => t.textContent)
    expect(textos).toEqual(['60 kg', '10/11', '17/11'])
    const ys = [...container.querySelectorAll('polyline')[0]!.getAttribute('points')!.split(' ')].map((p) => p.split(',')[1])
    expect(new Set(ys).size).toBe(1)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('só os recordes são desenhados a laranja, e a legenda dos recordes só aparece se houver', () => {
    const { container, rerender } = render(<ProgressChart pontos={pontos} unidade="kg" descricao="d" />)
    expect(container.querySelectorAll('circle[fill="var(--amber)"]')).toHaveLength(1)
    rerender(<ProgressChart pontos={pontos.map((p) => ({ ...p, recorde: false }))} unidade="kg" descricao="d" />)
    expect(container.querySelectorAll('circle[fill="var(--amber)"]')).toHaveLength(0)
    expect(screen.queryByText(/pontos laranja/)).not.toBeInTheDocument()
  })

  it('o último ponto fica realçado, mesmo quando não é recorde', () => {
    const { container } = render(<ProgressChart pontos={pontos} unidade="kg" descricao="d" />)
    expect(container.querySelectorAll('circle[r="4.5"]')).toHaveLength(1)
  })
})

describe('GraficoSemanas', () => {
  const semanas = [
    { inicio: '2026-11-16', feitos: 2, emCurso: false },
    { inicio: '2026-11-23', feitos: 1, emCurso: false },
    { inicio: '2026-11-30', feitos: 1, emCurso: true },
  ]

  it('descreve tudo em texto: cada semana, a atual e a meta', () => {
    render(<GraficoSemanas semanas={semanas} meta={2} />)
    expect(
      screen.getByRole('img', {
        name: 'Treinos por semana nas últimas 3 semanas: 2, 1, 1 (semana em curso). Meta: 2 por semana.',
      }),
    ).toBeInTheDocument()
  })

  it('conta as semanas passadas em que a meta foi cumprida (sem contar a atual)', () => {
    render(<GraficoSemanas semanas={semanas} meta={2} />)
    expect(screen.getByText(/Cumpriste a meta em 1 das últimas 2 semanas/)).toBeInTheDocument()
  })

  it('singular quando a meta é 1', () => {
    render(<GraficoSemanas semanas={semanas} meta={1} />)
    expect(screen.getByText(/1 treino por semana/)).toBeInTheDocument()
  })

  it('mostra as datas das segundas-feiras e "agora" na semana em curso', () => {
    const { container } = render(<GraficoSemanas semanas={semanas} meta={2} />)
    const textos = [...container.querySelectorAll('svg text')].map((t) => t.textContent)
    expect(textos).toContain('16/11')
    expect(textos).toContain('23/11')
    expect(textos).toContain('agora')
  })

  it('semanas sem treinos não desenham barra nem número, e não há valores inválidos', () => {
    const vazias = semanas.map((s) => ({ ...s, feitos: 0 }))
    const { container } = render(<GraficoSemanas semanas={vazias} meta={3} />)
    expect(container.querySelectorAll('rect')).toHaveLength(0)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('uma semana acima da meta cabe no gráfico', () => {
    const { container } = render(<GraficoSemanas semanas={[{ inicio: '2026-11-30', feitos: 9, emCurso: true }]} meta={2} />)
    const barra = container.querySelector('rect')!
    expect(Number(barra.getAttribute('y'))).toBeGreaterThanOrEqual(0)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('semanas anteriores ao arranque não contam como falhadas nem têm meta', () => {
    const comAnteriores = [
      { inicio: '2026-11-09', feitos: 0, emCurso: false, anterior: true },
      { inicio: '2026-11-16', feitos: 0, emCurso: false, anterior: true },
      { inicio: '2026-11-23', feitos: 2, emCurso: false },
      { inicio: '2026-11-30', feitos: 1, emCurso: true },
    ]
    const { container } = render(<GraficoSemanas semanas={comAnteriores} meta={2} />)
    expect(screen.getByText(/Cumpriste a meta em 1 das últimas 1 semanas/)).toBeInTheDocument()
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('(antes de começares)')
    expect(container.querySelector('[data-testid="linha-da-meta"]')?.getAttribute('d')).toMatch(/^M160 /)
  })

  it('sem semanas não desenha nada', () => {
    const { container } = render(<GraficoSemanas semanas={[]} meta={2} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('GraficoSemanas com metas diferentes por semana', () => {
  it('uma semana antiga com meta 2 cumprida conta, mesmo que a meta atual seja 3', () => {
    const semanas = [
      { inicio: '2026-11-16', feitos: 2, emCurso: false, meta: 2 },
      { inicio: '2026-11-23', feitos: 2, emCurso: false, meta: 2 },
      { inicio: '2026-11-30', feitos: 0, emCurso: true, meta: 3 },
    ]
    render(<GraficoSemanas semanas={semanas} meta={3} />)
    expect(screen.getByText(/Cumpriste a meta em 2 das últimas 2 semanas/)).toBeInTheDocument()
  })
})

describe('GraficoSemanas: a meta de cada semana', () => {
  // Mudou de 2 para 4 treinos por semana na semana de 23/11.
  const semanas = [
    { inicio: '2026-11-16', feitos: 2, emCurso: false, meta: 2 },
    { inicio: '2026-11-23', feitos: 3, emCurso: false, meta: 4 },
    { inicio: '2026-11-30', feitos: 1, emCurso: true, meta: 4 },
  ]

  it('a linha da meta faz um degrau na semana em que a meta mudou', () => {
    const y = (n: number) => 100 - n * 10
    expect(caminhoDaMeta(semanas, (s) => s.meta!, y, 100)).toBe('M0 80 H100 V60 H200 V60 H300')
  })

  it('a linha interrompe-se nas semanas de pausa (não pedem meta)', () => {
    const comPausa = [semanas[0]!, { ...semanas[1]!, pausada: true }, semanas[2]!]
    expect(caminhoDaMeta(comPausa, (s) => s.meta!, (n) => 100 - n * 10, 100)).toBe('M0 80 H100 M200 60 H300')
  })

  it('sem semanas com meta não há linha', () => {
    const pausadas = semanas.map((s) => ({ ...s, pausada: true }))
    const { container } = render(<GraficoSemanas semanas={pausadas} meta={4} />)
    expect(container.querySelector('[data-testid="linha-da-meta"]')).toBeNull()
  })

  it('o gráfico desenha a linha em degrau, não uma reta na meta atual', () => {
    const { container } = render(<GraficoSemanas semanas={semanas} meta={4} />)
    const d = container.querySelector('[data-testid="linha-da-meta"]')!.getAttribute('d')!
    expect(d).toMatch(/^M0 [\d.]+ H[\d.]+ V[\d.]+/)
    expect(container.querySelectorAll('line')).toHaveLength(1) // só a linha de base
  })

  it('diz em texto que a meta mudou e qual era a de cada semana', () => {
    render(<GraficoSemanas semanas={semanas} meta={4} />)
    expect(
      screen.getByRole('img', {
        name: 'Treinos por semana nas últimas 3 semanas: 2 de 2, 3 de 4, 1 de 4 (semana em curso). A meta mudou; a atual é 4 por semana.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(/meta de cada semana: mudou quando mudaste de plano \(agora são 4 treinos por semana\)/)).toBeInTheDocument()
    expect(screen.getByText(/Cumpriste a meta em 1 das últimas 2 semanas/)).toBeInTheDocument()
  })

  it('com a mesma meta em todas as semanas, o texto fica como antes', () => {
    render(<GraficoSemanas semanas={semanas.map((s) => ({ ...s, meta: 4 }))} meta={4} />)
    expect(screen.getByText(/A linha tracejada é a tua meta \(4 treinos por semana\)/)).toBeInTheDocument()
  })
})
