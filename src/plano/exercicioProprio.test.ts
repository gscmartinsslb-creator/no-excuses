import { describe, expect, it } from 'vitest'
import {
  camposIniciais,
  NOMES_DOS_GRUPOS,
  parametrosPorOmissao,
  validarExercicioProprio,
  validarParametros,
  type CamposExercicioProprio,
} from './exercicioProprio'
import { BIBLIOTECA } from './biblioteca'
import { GRUPOS } from './tipos'

function campos(parcial: Partial<CamposExercicioProprio> = {}): CamposExercicioProprio {
  return { ...camposIniciais(), nome: 'Remada no TRX', grupo: 'costas', ...parcial }
}

describe('NOMES_DOS_GRUPOS', () => {
  it('tem um nome em português para cada grupo muscular', () => {
    for (const g of GRUPOS) expect(NOMES_DOS_GRUPOS[g].length, g).toBeGreaterThan(2)
  })
})

describe('validarExercicioProprio', () => {
  it('aceita um exercício normal e converte tudo', () => {
    const r = validarExercicioProprio(campos())
    expect(r).toEqual({
      ok: true,
      valor: {
        nome: 'Remada no TRX',
        grupo: 'costas',
        tempo: false,
        series: 3,
        repsMin: 8,
        repsMax: 12,
        descansoSeg: 60,
      },
    })
  })

  it('limpa espaços no nome', () => {
    const r = validarExercicioProprio(campos({ nome: '   Remada    no   TRX  ' }))
    expect(r.ok && r.valor.nome).toBe('Remada no TRX')
  })

  it('aceita exercícios medidos em segundos', () => {
    const r = validarExercicioProprio(campos({ tempo: true, repsMin: '30', repsMax: '45' }))
    expect(r.ok && r.valor.tempo).toBe(true)
  })

  it('exige nome, com 2 a 60 caracteres', () => {
    const erro = (nome: string) => {
      const r = validarExercicioProprio(campos({ nome }))
      return r.ok ? null : r.erros.nome
    }
    expect(erro('')).toBeTruthy()
    expect(erro('   ')).toBeTruthy()
    expect(erro('a')).toBeTruthy()
    expect(erro('ab')).toBeNull()
    expect(erro('a'.repeat(60))).toBeNull()
    expect(erro('a'.repeat(61))).toBeTruthy()
  })

  it('exige um grupo muscular válido', () => {
    const r = validarExercicioProprio(campos({ grupo: '' }))
    expect(!r.ok && r.erros.grupo).toBe('Escolhe o grupo muscular.')
    const invalido = validarExercicioProprio(campos({ grupo: 'dedos' as never }))
    expect(!invalido.ok && invalido.erros.grupo).toBeTruthy()
  })

  it('verifica os limites das séries (1 a 10)', () => {
    const erro = (series: string) => {
      const r = validarExercicioProprio(campos({ series }))
      return r.ok ? null : r.erros.series
    }
    for (const mau of ['', '0', '11', '2,5', 'três', '-1']) expect(erro(mau), mau).toBeTruthy()
    expect(erro('1')).toBeNull()
    expect(erro('10')).toBeNull()
  })

  it('verifica as repetições (1 a 200) e que o mínimo não passa o máximo', () => {
    const erros = (repsMin: string, repsMax: string) => {
      const r = validarExercicioProprio(campos({ repsMin, repsMax }))
      return r.ok ? {} : r.erros
    }
    expect(erros('0', '12').repsMin).toBeTruthy()
    expect(erros('8', '201').repsMax).toBeTruthy()
    expect(erros('12', '8').repsMax).toMatch(/igual ou maior/)
    expect(erros('8', '8')).toEqual({})
    expect(erros('1', '200')).toEqual({})
  })

  it('fala em segundos quando o exercício é medido em tempo', () => {
    const r = validarExercicioProprio(campos({ tempo: true, repsMin: '0' }))
    expect(!r.ok && r.erros.repsMin).toMatch(/segundos/)
  })

  it('verifica o descanso (0 a 600 segundos)', () => {
    const erro = (descanso: string) => {
      const r = validarExercicioProprio(campos({ descanso }))
      return r.ok ? null : r.erros.descanso
    }
    expect(erro('0')).toBeNull()
    expect(erro('600')).toBeNull()
    for (const mau of ['', '601', '-5', '1,5', 'muito']) expect(erro(mau), mau).toBeTruthy()
  })

  it('junta todos os erros de uma só vez', () => {
    const r = validarExercicioProprio({ nome: '', grupo: '', tempo: false, series: '', repsMin: '', repsMax: '', descanso: '' })
    expect(!r.ok && Object.keys(r.erros).sort()).toEqual(['descanso', 'grupo', 'nome', 'repsMax', 'repsMin', 'series'])
  })

  it('os valores por defeito, só com nome e grupo, são válidos', () => {
    expect(validarExercicioProprio({ ...camposIniciais(), nome: 'Teste', grupo: 'core' }).ok).toBe(true)
  })
})

describe('validarParametros', () => {
  const ok = { series: '3', repsMin: '8', repsMax: '10', descanso: '90' }

  it('converte os textos em números', () => {
    expect(validarParametros(ok, false)).toEqual({
      ok: true,
      valor: { series: 3, repsMin: 8, repsMax: 10, descansoSeg: 90 },
    })
  })

  it('usa as mesmas mensagens do exercício próprio, com segundos se for de tempo', () => {
    const r = validarParametros({ series: '0', repsMin: '0', repsMax: '300', descanso: '601' }, true)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.erros.series).toBe('As séries têm de ser um número inteiro entre 1 e 10.')
      expect(r.erros.repsMin).toBe('O mínimo de segundos tem de ser um número inteiro entre 1 e 200.')
      expect(r.erros.repsMax).toBe('O máximo de segundos tem de ser um número inteiro entre 1 e 200.')
      expect(r.erros.descanso).toBe('O descanso tem de ser um número inteiro de segundos entre 0 e 600.')
    }
  })

  it('o mínimo não pode passar o máximo', () => {
    const r = validarParametros({ ...ok, repsMin: '12', repsMax: '8' }, false)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erros.repsMax).toBe('O máximo tem de ser igual ou maior do que o mínimo.')
  })
})

describe('parametrosPorOmissao', () => {
  it('composto: 3 × 8-10 com 90 s', () => {
    expect(parametrosPorOmissao({ composto: true, tempo: false })).toEqual({ series: '3', repsMin: '8', repsMax: '10', descanso: '90' })
  })
  it('isolamento: 3 × 10-15 com 60 s', () => {
    expect(parametrosPorOmissao({ composto: false, tempo: false })).toEqual({ series: '3', repsMin: '10', repsMax: '15', descanso: '60' })
  })
  it('tempo: 3 × 30-45 s com 45 s de descanso', () => {
    expect(parametrosPorOmissao({ composto: false, tempo: true })).toEqual({ series: '3', repsMin: '30', repsMax: '45', descanso: '45' })
  })
  it('os valores por omissão são sempre válidos para todos os exercícios da biblioteca', () => {
    for (const e of BIBLIOTECA) {
      expect(validarParametros(parametrosPorOmissao(e), e.tempo).ok, e.key).toBe(true)
    }
  })
})
