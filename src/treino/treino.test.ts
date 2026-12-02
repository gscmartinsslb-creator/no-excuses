import { describe, expect, it } from 'vitest'
import { campoCsv, treinosEmCsv } from '../privacidade/csv'
import {
  ajustarDescanso,
  DESCANSO_MAXIMO_SEG,
  formatarRelogio,
  guardarDescanso,
  iniciarDescanso,
  lerDescansoGuardado,
  segundosRestantes,
} from './descanso'
import { discosPorLado } from './discos'
import { lerInicio, marcarInicio } from './inicio'
import { guardarPreferencias, lerPreferencias, PREFERENCIAS_POR_OMISSAO } from './preferencias'
import { resumoDoTreino, textoDuracao, textoKg } from './calculosDoResumo'

/** Uma memória falsa, igual ao localStorage no que interessa. */
function memoria(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial))
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    removeItem: (k: string) => void dados.delete(k),
    key: (i: number) => [...dados.keys()][i] ?? null,
    get length() {
      return dados.size
    },
  }
}

describe('descanso', () => {
  it('começa com a duração pedida e conta os segundos que faltam', () => {
    const d = iniciarDescanso(90, 1000)
    expect(d).toEqual({ fimEm: 91_000, total: 90 })
    expect(segundosRestantes(d!, 1000)).toBe(90)
    expect(segundosRestantes(d!, 30_500)).toBe(61)
    expect(segundosRestantes(d!, 91_000)).toBe(0)
    expect(segundosRestantes(d!, 99_000)).toBe(0)
  })

  it('não começa sem duração válida e nunca passa dos 10 minutos', () => {
    for (const mau of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) expect(iniciarDescanso(mau, 0)).toBeNull()
    expect(iniciarDescanso(5000, 0)?.total).toBe(DESCANSO_MAXIMO_SEG)
  })

  it('+15 e −15 ajustam o tempo; tirar tudo termina o descanso', () => {
    const d = iniciarDescanso(60, 0)!
    expect(segundosRestantes(ajustarDescanso(d, 15, 0)!, 0)).toBe(75)
    expect(ajustarDescanso(d, 15, 0)?.total).toBe(75)
    expect(segundosRestantes(ajustarDescanso(d, -15, 0)!, 0)).toBe(45)
    expect(ajustarDescanso(d, -60, 0)).toBeNull()
    expect(ajustarDescanso(d, -80, 0)).toBeNull()
    expect(segundosRestantes(ajustarDescanso(d, 9999, 0)!, 0)).toBe(DESCANSO_MAXIMO_SEG)
  })

  it('formata o relógio', () => {
    expect(formatarRelogio(0)).toBe('0:00')
    expect(formatarRelogio(65)).toBe('1:05')
    expect(formatarRelogio(600)).toBe('10:00')
    expect(formatarRelogio(-3)).toBe('0:00')
  })

  it('sobrevive a recarregar a página, mas só enquanto ainda faltar tempo', () => {
    const m = memoria()
    const d = iniciarDescanso(90, 1000)
    guardarDescanso(m, d)
    expect(lerDescansoGuardado(m, 2000)).toEqual(d)
    expect(lerDescansoGuardado(m, 91_000)).toBeNull()
    guardarDescanso(m, null)
    expect(lerDescansoGuardado(m, 2000)).toBeNull()
  })

  it('ignora o que estiver estragado na memória', () => {
    for (const lixo of ['', 'não é json', '[]', '{"fimEm":"x","total":3}', '{"fimEm":5000000000000,"total":90}', '{"fimEm":9000,"total":0}']) {
      expect(lerDescansoGuardado(memoria({ 'no-excuses:descanso': lixo }), 1000), lixo).toBeNull()
    }
  })
})

describe('preferências do treino', () => {
  it('por omissão está tudo ligado', () => {
    expect(lerPreferencias(memoria())).toEqual(PREFERENCIAS_POR_OMISSAO)
    expect(PREFERENCIAS_POR_OMISSAO).toEqual({ descansoAutomatico: true, som: true, vibracao: true, ecraLigado: true })
  })

  it('guarda e lê; valores estragados voltam ao normal', () => {
    const m = memoria()
    guardarPreferencias({ ...PREFERENCIAS_POR_OMISSAO, som: false }, m)
    expect(lerPreferencias(m)).toEqual({ ...PREFERENCIAS_POR_OMISSAO, som: false })
    expect(lerPreferencias(memoria({ 'no-excuses:preferencias-treino': '{"som":"talvez","vibracao":false}' }))).toEqual({
      ...PREFERENCIAS_POR_OMISSAO,
      vibracao: false,
    })
    expect(lerPreferencias(memoria({ 'no-excuses:preferencias-treino': 'lixo' }))).toEqual(PREFERENCIAS_POR_OMISSAO)
  })
})

describe('início do treino', () => {
  it('guarda a primeira hora do dia e não a muda', () => {
    const m = memoria()
    expect(lerInicio(m, '2026-12-02')).toBeNull()
    marcarInicio(m, '2026-12-02', 1000)
    marcarInicio(m, '2026-12-02', 5000)
    expect(lerInicio(m, '2026-12-02')).toBe(1000)
  })

  it('apaga as marcas de outros dias', () => {
    const m = memoria()
    marcarInicio(m, '2026-12-01', 1000)
    marcarInicio(m, '2026-12-02', 2000)
    expect(lerInicio(m, '2026-12-01')).toBeNull()
    expect(lerInicio(m, '2026-12-02')).toBe(2000)
  })
})

describe('calculadora de discos', () => {
  it('80 kg numa barra de 20: 20 + 10 de cada lado', () => {
    expect(discosPorLado(80, 20)).toEqual({ tipo: 'ok', barra: 20, lado: [25, 5], carregado: 80, falta: 0 })
  })

  it('usa os discos pequenos e arredonda para baixo quando não dá exato', () => {
    const r = discosPorLado(62.5, 20)
    expect(r).toMatchObject({ tipo: 'ok', lado: [20, 1.25], carregado: 62.5, falta: 0 })
    const impossivel = discosPorLado(61, 20)
    expect(impossivel).toMatchObject({ tipo: 'ok', carregado: 60, falta: 1 })
  })

  it('só a barra e menos do que a barra', () => {
    expect(discosPorLado(20, 20)).toEqual({ tipo: 'so-barra', barra: 20 })
    expect(discosPorLado(15, 20)).toEqual({ tipo: 'menos-que-a-barra', barra: 20 })
    expect(discosPorLado(40, 15)).toMatchObject({ tipo: 'ok', lado: [10, 2.5], carregado: 40 })
  })

  it('o total carregado nunca passa do pedido', () => {
    for (let total = 20; total <= 300; total += 0.5) {
      const r = discosPorLado(total, 20)
      if (r.tipo === 'ok') {
        expect(r.carregado).toBeLessThanOrEqual(total + 1e-9)
        expect(total - r.carregado).toBeLessThan(2.5 + 1e-9)
      }
    }
  })
})

describe('resumo do treino', () => {
  const series = [
    { exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 },
    { exercicioKey: 'supino-plano', numero: 2, reps: 6, pesoKg: 62.5 },
    { exercicioKey: 'prancha', numero: 1, reps: 45, pesoKg: 0 },
    { exercicioKey: 'prancha', numero: 2, reps: 40, pesoKg: 10 },
  ]
  const eTempo = (k: string) => k === 'prancha'

  it('conta séries, exercícios, volume (sem tempo) e XP', () => {
    expect(resumoDoTreino(series, eTempo)).toEqual({
      series: 4,
      exercicios: 2,
      volumeKg: 60 * 8 + 62.5 * 6,
      xp: 50 + 2 * 5,
    })
  })

  it('sem séries não há XP nem volume', () => {
    expect(resumoDoTreino([], eTempo)).toEqual({ series: 0, exercicios: 0, volumeKg: 0, xp: 0 })
  })

  it('a duração: mínimo 1 minuto, horas quando passa de 60', () => {
    expect(textoDuracao(null, 5000)).toBeNull()
    expect(textoDuracao(1000, 500)).toBeNull()
    expect(textoDuracao(0, 10_000)).toBe('1 min')
    expect(textoDuracao(0, 42 * 60_000)).toBe('42 min')
    expect(textoDuracao(0, 65 * 60_000)).toBe('1 h 05 min')
  })

  it('escreve o peso com vírgula', () => {
    expect(textoKg(62.5)).toBe('62,5 kg')
    expect(textoKg(855)).toBe('855 kg')
  })
})

describe('treinos em CSV', () => {
  const exportacao = JSON.stringify({
    treinos: [
      { id: 'w1', workout_date: '2026-12-02', plan_day: 'Empurrar' },
      { id: 'w0', workout_date: '2026-12-01', plan_day: null },
    ],
    exercicios_proprios: [{ id: 'abc', name: '=HIPERLIGACAO("x")' }],
    series: [
      { workout_id: 'w1', exercise_key: 'supino-plano', set_number: 2, reps: 6, weight_kg: 62.5 },
      { workout_id: 'w1', exercise_key: 'supino-plano', set_number: 1, reps: 8, weight_kg: 60 },
      { workout_id: 'w1', exercise_key: 'u:abc', set_number: 1, reps: 10, weight_kg: 0 },
      { workout_id: 'w0', exercise_key: 'desconhecido', set_number: 1, reps: 5, weight_kg: 20 },
    ],
  })

  it('tem cabeçalho, ordena por data e usa vírgula decimal e ponto e vírgula', () => {
    const linhas = treinosEmCsv(exportacao).replace('﻿', '').trim().split('\r\n')
    expect(linhas[0]).toBe('Data;Treino;Exercício;Série;Carga (kg);Repetições ou segundos')
    expect(linhas[1]).toBe('2026-12-01;;desconhecido;1;20;5')
    expect(linhas).toContain('2026-12-02;Empurrar;Supino plano com barra;1;60;8')
    expect(linhas).toContain('2026-12-02;Empurrar;Supino plano com barra;2;62,5;6')
  })

  it('começa com BOM para o Excel e usa o nome dos exercícios próprios sem deixar passar fórmulas', () => {
    const csv = treinosEmCsv(exportacao)
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toContain("'=HIPERLIGACAO(")
    expect(csv).not.toMatch(/;=HIPERLIGACAO/)
  })

  it('campoCsv escapa aspas, separadores e fórmulas', () => {
    expect(campoCsv('simples')).toBe('simples')
    expect(campoCsv('a;b')).toBe('"a;b"')
    expect(campoCsv('diz "olá"')).toBe('"diz ""olá"""')
    for (const f of ['=1+1', '+1', '-1', '@x']) expect(campoCsv(f).startsWith("'")).toBe(true)
  })

  it('sem séries devolve só o cabeçalho', () => {
    const csv = treinosEmCsv('{}').replace('﻿', '').trim().split('\r\n')
    expect(csv).toHaveLength(1)
  })
})
