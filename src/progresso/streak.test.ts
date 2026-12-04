import { describe, expect, it } from 'vitest'
import { calcularStreak, metaDaSemana, type MetaDoPlano } from './streak'

/*
 * Calendário usado nos testes (semanas de segunda a domingo):
 *   Nov 2 | Nov 9 | Nov 16 | Nov 23 | Nov 30 (semana atual: terça é 1 de dezembro)
 */
const TERCA = '2026-12-01'
const QUINTA = '2026-12-03'

describe('semana em curso', () => {
  it('sem treinos: streak 0 e a semana ainda está a tempo', () => {
    const r = calcularStreak([], 2, TERCA, TERCA)
    expect(r.streak).toBe(0)
    expect(r.semanaAtual).toEqual({
      inicio: '2026-11-30',
      feitos: 0,
      meta: 2,
      faltam: 2,
      diasDisponiveis: 6,
      estado: 'a-tempo',
      protegida: true,
      pausada: false,
    })
    expect(r.semanasCumpridas).toBe(0)
    expect(r.semanasSeguidas).toBe(0)
  })

  it('um treino hoje: streak 1 e falta um', () => {
    const r = calcularStreak([TERCA], 2, TERCA, TERCA)
    expect(r.streak).toBe(1)
    expect(r.semanaAtual).toMatchObject({ feitos: 1, faltam: 1, diasDisponiveis: 5, estado: 'a-tempo' })
  })

  it('cumpre a meta com treinos em quaisquer dois dias da semana', () => {
    const r = calcularStreak([TERCA, QUINTA], 2, QUINTA, TERCA)
    expect(r.semanaAtual.estado).toBe('cumprida')
    expect(r.semanaAtual.faltam).toBe(0)
    expect(r.streak).toBe(2)
    expect(r.semanasCumpridas).toBe(1)
    expect(r.semanasSeguidas).toBe(1)
  })

  it('um treino noutro dia que não o planeado conta na mesma (quarta em vez de terça)', () => {
    const r = calcularStreak(['2026-12-02', '2026-12-04'], 2, '2026-12-04', TERCA)
    expect(r.semanaAtual.estado).toBe('cumprida')
  })

  it('treinar mais do que a meta continua a contar para o streak', () => {
    const r = calcularStreak(['2026-11-23', '2026-11-24', '2026-11-26'], 2, TERCA, '2026-11-23')
    expect(r.streak).toBe(3)
    expect(r.semanasCumpridas).toBe(1)
  })
})

describe('estado da semana ao longo dos dias (meta 2)', () => {
  const inicio = '2026-11-30'

  it('segunda sem treinos: 7 dias disponíveis, a tempo', () => {
    const r = calcularStreak([], 2, '2026-11-30', inicio)
    expect(r.semanaAtual).toMatchObject({ diasDisponiveis: 7, estado: 'a-tempo' })
  })

  it('sábado sem treinos: só dá para cumprir treinando sábado e domingo (no limite)', () => {
    const r = calcularStreak([], 2, '2026-12-05', inicio)
    expect(r.semanaAtual).toMatchObject({ diasDisponiveis: 2, faltam: 2, estado: 'no-limite' })
  })

  it('domingo sem treinos: já não dá para cumprir (perdida)', () => {
    const r = calcularStreak([], 2, '2026-12-06', inicio)
    expect(r.semanaAtual).toMatchObject({ diasDisponiveis: 1, faltam: 2, estado: 'perdida' })
  })

  it('domingo com um treino durante a semana: ainda dá, mas no limite', () => {
    const r = calcularStreak([TERCA], 2, '2026-12-06', inicio)
    expect(r.semanaAtual).toMatchObject({ diasDisponiveis: 1, faltam: 1, estado: 'no-limite' })
  })

  it('treinar hoje gasta o dia: domingo com um treino só hoje já não dá para cumprir', () => {
    const r = calcularStreak(['2026-12-06'], 2, '2026-12-06', inicio)
    expect(r.semanaAtual).toMatchObject({ feitos: 1, diasDisponiveis: 0, faltam: 1, estado: 'perdida' })
  })

  it('meta cumprida no domingo fica cumprida', () => {
    const r = calcularStreak(['2026-12-05', '2026-12-06'], 2, '2026-12-06', inicio)
    expect(r.semanaAtual.estado).toBe('cumprida')
  })
})

describe('semanas passadas', () => {
  it('uma semana cumprida soma-se à semana atual', () => {
    // Semana de 23 de novembro cumprida; hoje já há 1 treino.
    const r = calcularStreak(['2026-11-24', '2026-11-26', TERCA], 2, TERCA, '2026-11-20')
    expect(r.streak).toBe(3)
    expect(r.semanasCumpridas).toBe(1)
    expect(r.semanasSeguidas).toBe(1) // a semana atual ainda não está cumprida, mas a anterior sim
  })

  it('uma semana falhada (que não é a primeira) faz o streak voltar a zero', () => {
    const treinos = [
      '2026-11-03', '2026-11-05', // semana de 2 nov: cumprida
      '2026-11-10', //                 semana de 9 nov: só 1, FALHOU
      '2026-11-17', '2026-11-19', // semana de 16 nov: cumprida
      '2026-11-24', //                 semana de 23 nov: só 1, FALHOU
      TERCA,
    ]
    const r = calcularStreak(treinos, 2, TERCA, '2026-11-02')
    expect(r.streak).toBe(1) // só o treino de hoje: recomeçou depois da semana falhada
    expect(r.semanasCumpridas).toBe(2)
    expect(r.semanasSeguidas).toBe(0)
  })

  it('uma semana sem nenhum treino também falha', () => {
    const r = calcularStreak(['2026-11-03', '2026-11-05', TERCA], 2, TERCA, '2026-11-02')
    expect(r.streak).toBe(1)
  })

  it('o streak mantém-se ao longo de várias semanas cumpridas', () => {
    const treinos = [
      '2026-11-03', '2026-11-05',
      '2026-11-10', '2026-11-12',
      '2026-11-17', '2026-11-19',
      '2026-11-24', '2026-11-26',
      TERCA,
    ]
    const r = calcularStreak(treinos, 2, TERCA, '2026-11-02')
    expect(r.streak).toBe(9)
    expect(r.semanasCumpridas).toBe(4)
    expect(r.semanasSeguidas).toBe(4)
  })

  it('cumprir também a semana atual acrescenta uma semana seguida', () => {
    const treinos = [
      '2026-11-03', '2026-11-05',
      '2026-11-10', '2026-11-12',
      '2026-11-17', '2026-11-19',
      '2026-11-24', '2026-11-26',
      TERCA, QUINTA,
    ]
    const r = calcularStreak(treinos, 2, QUINTA, '2026-11-02')
    expect(r.streak).toBe(10)
    expect(r.semanasCumpridas).toBe(5)
    expect(r.semanasSeguidas).toBe(5)
  })

  it('as semanas seguidas contam para trás só até à primeira semana falhada', () => {
    const treinos = [
      '2026-11-03', '2026-11-05', // cumprida
      '2026-11-10', //               FALHOU
      '2026-11-17', '2026-11-19', // cumprida
      '2026-11-24', '2026-11-26', // cumprida
      TERCA, QUINTA, //              atual cumprida
    ]
    const r = calcularStreak(treinos, 2, QUINTA, '2026-11-02')
    expect(r.semanasSeguidas).toBe(3)
    expect(r.semanasCumpridas).toBe(4)
  })

  it('a meta usada é a do plano atual, para todas as semanas', () => {
    // Com meta 3, duas semanas de 2 treinos falham.
    const treinos = ['2026-11-17', '2026-11-19', '2026-11-24', '2026-11-26', TERCA]
    const r = calcularStreak(treinos, 3, TERCA, '2026-11-10')
    expect(r.semanasCumpridas).toBe(0)
    expect(r.streak).toBe(1)
  })
})

describe('primeira semana protegida', () => {
  it('só a semana de arranque está marcada como protegida', () => {
    expect(calcularStreak([], 2, TERCA, TERCA).semanaAtual.protegida).toBe(true)
    expect(calcularStreak([], 2, TERCA, '2026-11-25').semanaAtual.protegida).toBe(false)
    expect(calcularStreak([], 2, TERCA, '2026-11-02').semanaAtual.protegida).toBe(false)
  })

  it('a semana de arranque não falha, mesmo com menos treinos do que a meta', () => {
    // Começou numa quarta (25 nov) e só treinou na quinta; esse treino continua a contar.
    const r = calcularStreak(['2026-11-26', TERCA], 2, TERCA, '2026-11-25')
    expect(r.streak).toBe(2)
    expect(r.semanasCumpridas).toBe(0)
  })

  it('sem a proteção (se não for a primeira semana), essa mesma semana falharia', () => {
    const r = calcularStreak(['2026-11-26', TERCA], 2, TERCA, '2026-11-02')
    expect(r.streak).toBe(1)
  })

  it('arrancar num domingo e não treinar nessa semana não é penalizado', () => {
    const r = calcularStreak([], 2, TERCA, '2026-11-29')
    expect(r.streak).toBe(0)
    expect(r.semanasCumpridas).toBe(0)
  })

  it('mas a semana seguinte à de arranque já conta', () => {
    // Arranque a 16 nov (protegida). Semana de 23 nov sem treinos: falha. Hoje sem treinos.
    const r = calcularStreak(['2026-11-17'], 2, TERCA, '2026-11-16')
    expect(r.streak).toBe(0)
  })

  it('treinos anteriores à data de início também recuam a semana de arranque', () => {
    const r = calcularStreak(['2026-11-10', '2026-11-12'], 2, TERCA, TERCA)
    // Semana de 9 nov cumprida (+2); 16 e 23 de novembro falharam: streak a zero.
    expect(r.semanasCumpridas).toBe(1)
    expect(r.streak).toBe(0)
  })
})

describe('dados estranhos', () => {
  it('ignora treinos no futuro', () => {
    const r = calcularStreak([TERCA, QUINTA, '2026-12-20'], 2, TERCA, TERCA)
    expect(r.streak).toBe(1)
    expect(r.semanaAtual.feitos).toBe(1)
  })

  it('ignora datas repetidas', () => {
    const r = calcularStreak([TERCA, TERCA, TERCA], 2, TERCA, TERCA)
    expect(r.semanaAtual.feitos).toBe(1)
    expect(r.streak).toBe(1)
  })

  it('não depende da ordem das datas', () => {
    const a = calcularStreak(['2026-11-24', '2026-11-26', TERCA], 2, TERCA, '2026-11-20')
    const b = calcularStreak([TERCA, '2026-11-26', '2026-11-24'], 2, TERCA, '2026-11-20')
    expect(a).toEqual(b)
  })

  it('uma data de início no futuro não rebenta', () => {
    const r = calcularStreak([], 2, TERCA, '2026-12-10')
    expect(r.streak).toBe(0)
  })

  it('recusa metas inválidas', () => {
    expect(() => calcularStreak([], 0, TERCA, TERCA)).toThrow(/Meta semanal/)
    expect(() => calcularStreak([], 1.5, TERCA, TERCA)).toThrow(/Meta semanal/)
    expect(() => calcularStreak([], -2, TERCA, TERCA)).toThrow(/Meta semanal/)
  })

  it('recusa datas inválidas com uma mensagem clara', () => {
    expect(() => calcularStreak([], 2, 'ontem', TERCA)).toThrow(/Data de hoje/)
    expect(() => calcularStreak([], 2, TERCA, '2026-02-30')).toThrow(/Data de início/)
    expect(() => calcularStreak(['lixo'], 2, TERCA, TERCA)).toThrow(/Data de treino/)
  })

  it('aguenta anos de histórico depressa', () => {
    const treinos: string[] = []
    for (let i = 0; i < 520; i++) treinos.push(`${2016 + Math.floor(i / 104)}-01-0${(i % 7) + 1}`)
    const antes = performance.now()
    calcularStreak(treinos, 3, TERCA, '2016-01-01')
    expect(performance.now() - antes).toBeLessThan(500)
  })
})

describe('viragem do ano e mudança de hora', () => {
  it('a semana que atravessa o Ano Novo conta como uma só', () => {
    // Segunda 28 dez a domingo 3 jan.
    const r = calcularStreak(['2026-12-29', '2027-01-01'], 2, '2027-01-01', '2026-12-28')
    expect(r.semanaAtual.inicio).toBe('2026-12-28')
    expect(r.semanaAtual.estado).toBe('cumprida')
  })

  it('a semana da mudança de hora tem os mesmos 7 dias', () => {
    // Domingo 29 de março de 2026: relógios adiantam 1 hora.
    const r = calcularStreak(['2026-03-24', '2026-03-29'], 2, '2026-03-29', '2026-03-23')
    expect(r.semanaAtual.inicio).toBe('2026-03-23')
    expect(r.semanaAtual.estado).toBe('cumprida')
  })
})

describe('semana de pausa', () => {
  const INICIO = '2026-11-02'
  const treinos = ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12', '2026-11-24', '2026-11-26']

  it('uma semana pausada no passado congela o streak: não cai e não conta como cumprida', () => {
    const sem = calcularStreak(treinos, 2, TERCA, INICIO, [])
    expect(sem.streak).toBe(2) // a semana de 16/11 sem treinos voltou a zero
    const com = calcularStreak(treinos, 2, TERCA, INICIO, ['2026-11-16'])
    expect(com.streak).toBe(6)
    expect(com.semanasCumpridas).toBe(3)
    expect(com.semanasSeguidas).toBe(3) // a pausa nem quebra nem soma
  })

  it('qualquer dia da semana serve para indicar a pausa', () => {
    expect(calcularStreak(treinos, 2, TERCA, INICIO, ['2026-11-19']).streak).toBe(6)
    expect(calcularStreak(treinos, 2, TERCA, INICIO, ['2026-11-22']).streak).toBe(6)
  })

  it('na semana em curso pausada o streak não sobe e a semana não conta', () => {
    const treinosAteHoje = ['2026-11-24', '2026-11-26', TERCA]
    const normal = calcularStreak(treinosAteHoje, 2, TERCA, INICIO, [])
    expect(normal.streak).toBe(3)
    const r = calcularStreak(treinosAteHoje, 2, TERCA, INICIO, ['2026-12-03'])
    expect(r.streak).toBe(2)
    expect(r.semanaAtual.pausada).toBe(true)
    expect(r.semanasCumpridas).toBe(1)
    expect(r.semanasSeguidas).toBe(1)
  })

  it('a pausa de outra semana não afeta a semana em curso', () => {
    expect(calcularStreak([TERCA], 2, TERCA, INICIO, ['2026-11-16']).semanaAtual.pausada).toBe(false)
  })

  it('uma pausa por engano em data inválida é recusada', () => {
    expect(() => calcularStreak([], 2, TERCA, INICIO, ['ontem'])).toThrow()
  })
})

describe('meta de cada semana (mudar de plano)', () => {
  const METAS: MetaDoPlano[] = [
    { desde: '2026-11-01', dias: 2 },
    { desde: '2026-12-02', dias: 3 },
  ]

  it('usa o plano que estava ativo na segunda-feira dessa semana', () => {
    expect(metaDaSemana('2026-11-30', METAS, 3)).toBe(2)
    expect(metaDaSemana('2026-12-07', METAS, 3)).toBe(3)
  })

  it('um plano criado na própria segunda-feira já conta nessa semana', () => {
    expect(metaDaSemana('2026-12-07', [{ desde: '2026-11-01', dias: 2 }, { desde: '2026-12-07', dias: 4 }], 4)).toBe(4)
  })

  it('semanas antes do primeiro plano usam o primeiro plano', () => {
    expect(metaDaSemana('2026-10-26', METAS, 3)).toBe(2)
  })

  it('sem histórico de planos usa a meta atual', () => {
    expect(metaDaSemana('2026-11-30', [], 3)).toBe(3)
  })

  // 2 treinos por semana desde 9/11, e 2 já feitos nesta semana (segunda 30/11 e terça 1/12).
  const DUAS_POR_SEMANA = [
    '2026-11-10', '2026-11-12',
    '2026-11-17', '2026-11-19',
    '2026-11-24', '2026-11-26',
    '2026-11-30', TERCA,
  ]

  it('mudar de 2 para 3 dias a meio da semana não muda esta semana', () => {
    const r = calcularStreak(DUAS_POR_SEMANA, 3, QUINTA, '2026-11-09', [], METAS)
    expect(r.semanaAtual.meta).toBe(2)
    expect(r.semanaAtual.estado).toBe('cumprida')
    expect(r.streak).toBe(calcularStreak(DUAS_POR_SEMANA, 2, QUINTA, '2026-11-09').streak)
    expect(r.streak).toBe(8)
  })

  it('as semanas antigas continuam cumpridas depois de subir a meta', () => {
    const r = calcularStreak(DUAS_POR_SEMANA, 3, '2026-12-08', '2026-11-09', [], METAS)
    expect(r.streak).toBe(8)
    expect(r.semanasSeguidas).toBe(4)
    expect(r.semanaAtual.meta).toBe(3)
    expect(r.semanaAtual.faltam).toBe(3)
  })

  it('conta criada a meio da semana, com o primeiro plano criado depois da segunda', () => {
    const r = calcularStreak([TERCA], 3, QUINTA, TERCA, [], [{ desde: '2026-12-02', dias: 3 }])
    expect(r.semanaAtual.meta).toBe(3)
    expect(r.semanaAtual.protegida).toBe(true)
  })
})
