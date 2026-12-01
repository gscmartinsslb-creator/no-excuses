import { describe, expect, it } from 'vitest'
import { FRASES, type Frase } from '../data/frases'
import { fraseDoDia, outraFrase } from './fraseDoDia'

const tres: Frase[] = [
  { id: 'q1', texto: 'a', autor: 'x' },
  { id: 'q2', texto: 'b', autor: 'x' },
  { id: 'q3', texto: 'c', autor: 'x' },
]

describe('frases da app', () => {
  it('há frases, com identificadores únicos no formato q<número> e textos preenchidos', () => {
    expect(FRASES.length).toBeGreaterThanOrEqual(100)
    const ids = FRASES.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const f of FRASES) {
      expect(f.id).toMatch(/^q[0-9]{1,4}$/) // o mesmo formato que a base de dados aceita
      expect(f.texto.trim().length).toBeGreaterThan(5)
      expect(f.autor.trim().length).toBeGreaterThan(1)
    }
  })

  it('não há duas frases com o mesmo texto', () => {
    const textos = FRASES.map((f) => f.texto.toLowerCase().replace(/\s+/g, ' ').trim())
    expect(new Set(textos).size).toBe(textos.length)
  })
})

describe('fraseDoDia', () => {
  it('é a mesma durante todo o dia', () => {
    expect(fraseDoDia('2026-12-01', FRASES)).toBe(fraseDoDia('2026-12-01', FRASES))
  })

  it('muda de um dia para o seguinte, por ordem', () => {
    expect(fraseDoDia('2026-01-01', tres).id).toBe('q1')
    expect(fraseDoDia('2026-01-02', tres).id).toBe('q2')
    expect(fraseDoDia('2026-01-03', tres).id).toBe('q3')
    expect(fraseDoDia('2026-01-04', tres).id).toBe('q1') // volta ao início
  })

  it('não repete a frase até acabarem todas', () => {
    const vistas = new Set<string>()
    for (let d = 0; d < FRASES.length; d++) {
      const dia = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10)
      vistas.add(fraseDoDia(dia, FRASES).id)
    }
    expect(vistas.size).toBe(FRASES.length)
  })

  it('funciona também para datas anteriores à referência', () => {
    expect(fraseDoDia('2025-12-31', tres).id).toBe('q3')
    expect(fraseDoDia('2025-12-30', tres).id).toBe('q2')
  })

  it('atravessa a mudança de ano e a mudança de hora sem saltos', () => {
    const a = fraseDoDia('2026-12-31', FRASES)
    const b = fraseDoDia('2027-01-01', FRASES)
    expect(a.id).not.toBe(b.id)
    const antes = fraseDoDia('2026-03-28', FRASES).id
    const depois = fraseDoDia('2026-03-29', FRASES).id // dia em que a hora muda em Portugal
    expect(antes).not.toBe(depois)
  })

  it('recusa uma lista vazia e uma data inválida', () => {
    expect(() => fraseDoDia('2026-12-01', [])).toThrow()
    expect(() => fraseDoDia('ontem', tres)).toThrow()
  })
})

describe('outraFrase', () => {
  it('nunca devolve a frase atual', () => {
    for (let i = 0; i < 50; i++) {
      expect(outraFrase(tres, 'q2').id).not.toBe('q2')
    }
  })

  it('usa o número aleatório recebido, mesmo nos extremos', () => {
    expect(outraFrase(tres, 'q1', () => 0).id).toBe('q2')
    expect(outraFrase(tres, 'q1', () => 0.999999).id).toBe('q3')
    expect(outraFrase(tres, 'q1', () => 1).id).toBe('q3') // nunca sai da lista
  })

  it('com uma só frase, devolve a mesma', () => {
    expect(outraFrase([tres[0] as Frase], 'q1').id).toBe('q1')
  })
})
