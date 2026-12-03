import { describe, expect, it } from 'vitest'
import { analisarAluno, exerciciosDoAluno, pontosDeForca } from './analise'
import { gerarAlunosDemo, SEMANAS_DE_HISTORICO } from './gerador'

// Uma quarta-feira fixa: os testes não dependem do dia em que correm.
const HOJE = '2026-12-02'
const alunos = gerarAlunosDemo(HOJE)
const aluno = (id: string) => alunos.find((a) => a.id === id)!
const analise = (id: string) => analisarAluno(aluno(id), HOJE)

describe('alunos fictícios da demonstração', () => {
  it('são 6, com ids e nomes diferentes, e geram-se sempre da mesma maneira', () => {
    expect(alunos).toHaveLength(6)
    expect(new Set(alunos.map((a) => a.id)).size).toBe(6)
    expect(new Set(alunos.map((a) => a.nome)).size).toBe(6)
    expect(gerarAlunosDemo(HOJE)).toEqual(alunos)
  })

  it('nenhum dado é do futuro e há um treino por dia no máximo', () => {
    for (const a of alunos) {
      const datas = a.treinos.map((t) => t.data)
      expect([...datas].sort().at(-1)! <= HOJE).toBe(true)
      expect(new Set(datas).size).toBe(datas.length)
      for (const lista of [a.sono, a.peso, a.bemEstar, a.comida]) {
        for (const x of lista) expect(x.data <= HOJE).toBe(true)
      }
    }
  })

  it('os valores são plausíveis (sono, peso, ânimo, calorias)', () => {
    for (const a of alunos) {
      for (const s of a.sono) {
        expect(s.horas).toBeGreaterThanOrEqual(4.5)
        expect(s.horas).toBeLessThanOrEqual(9.5)
        expect(s.qualidade).toBeGreaterThanOrEqual(1)
        expect(s.qualidade).toBeLessThanOrEqual(5)
      }
      for (const b of a.bemEstar) {
        expect(b.energia).toBeGreaterThanOrEqual(1)
        expect(b.humor).toBeLessThanOrEqual(5)
      }
      for (const p of a.peso) expect(p.kg).toBeGreaterThan(40)
      expect(a.comida).toHaveLength(14)
      expect(a.sono).toHaveLength(30)
    }
  })

  it('cada aluno tem histórico de 12 semanas e vários exercícios', () => {
    for (const a of alunos) {
      expect(analisarAluno(a, HOJE).semanas).toHaveLength(SEMANAS_DE_HISTORICO)
      expect(exerciciosDoAluno(a).length).toBeGreaterThanOrEqual(3)
    }
  })

  it('contam a história que dizem: Marta consistente, sem avisos de atenção', () => {
    const a = analise('marta')
    expect(a.adesao4).toBe(100)
    expect(a.precisaAtencao).toBe(false)
    expect(a.recordesRecentes).toBeGreaterThan(0)
  })

  it('Rui desaparece: adesão baixa, dorme pouco, precisa de atenção', () => {
    const a = analise('rui')
    expect(a.adesao4).toBeLessThan(50)
    expect(a.mediaSono14).toBeLessThan(6.5)
    expect(a.precisaAtencao).toBe(true)
    expect(a.alertas.some((x) => x.area === 'Treino' && x.tipo === 'atencao')).toBe(true)
    expect(a.alertas.some((x) => x.area === 'Sono')).toBe(true)
  })

  it('Inês treina sempre mas a força está parada e come pouca proteína', () => {
    const a = analise('ines')
    expect(a.adesao4).toBe(100)
    expect(a.recordesRecentes).toBe(0)
    expect(a.alertas.some((x) => x.area === 'Força' && x.tipo === 'info')).toBe(true)
    expect(a.alertas.some((x) => x.area === 'Comida')).toBe(true)
  })

  it('Tiago é irregular e perde peso; Beatriz cumpre sempre; Hugo bate recordes mas dorme pouco', () => {
    const tiago = aluno('tiago')
    expect(analise('tiago').adesao4).toBeLessThan(100)
    expect(tiago.peso[tiago.peso.length - 1]!.kg).toBeLessThan(tiago.peso[0]!.kg)
    expect(analise('beatriz').adesao4).toBe(100)
    const hugo = analise('hugo')
    expect(hugo.recordesRecentes).toBeGreaterThanOrEqual(2)
    expect(hugo.alertas.some((x) => x.area === 'Sono')).toBe(true)
  })

  it('a carga sobe ao longo do tempo, exceto quando o perfil é de estagnação', () => {
    const subida = (id: string) => {
      const pts = pontosDeForca(aluno(id)).filter((p) => p.exercicioKey === 'supino-plano' || p.exercicioKey === 'supino-halteres')
      return pts[pts.length - 1]!.pesoKg - pts[0]!.pesoKg
    }
    expect(subida('marta')).toBeGreaterThan(5)
    expect(subida('beatriz')).toBeGreaterThan(3)
  })

  it('os textos dos avisos não afirmam causas', () => {
    for (const a of alunos) {
      for (const x of analisarAluno(a, HOJE).alertas) {
        expect(x.texto).not.toMatch(/porque|por causa|devido a|culpa/i)
      }
    }
  })
})
