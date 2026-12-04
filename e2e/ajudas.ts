import type { Page } from '@playwright/test'

/** Parte do endereço do projeto Supabase; o site guarda a sessão com este nome. */
const REF_PROJETO = 'vlepdmkmwaejmnpfhvnh'
const ID_FALSO = '11111111-1111-1111-1111-111111111111'

function base64url(valor: unknown): string {
  return Buffer.from(JSON.stringify(valor)).toString('base64url')
}

export function sessaoFalsa() {
  const expira = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365
  const jwt = [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: ID_FALSO, role: 'authenticated', exp: expira }),
    'assinatura-falsa',
  ].join('.')
  return {
    access_token: jwt,
    token_type: 'bearer',
    expires_in: 60 * 60 * 24 * 365,
    expires_at: expira,
    refresh_token: 'refresh-falso',
    user: {
      id: ID_FALSO,
      aud: 'authenticated',
      role: 'authenticated',
      email: 'teste@exemplo.pt',
      user_metadata: { display_name: 'Teste' },
      app_metadata: {},
      created_at: new Date().toISOString(),
    },
  }
}

type LinhaExercicioPlano = {
  id: string
  position: number
  exercise_key: string | null
  user_exercise_id: string | null
  sets: number
  reps_min: number
  reps_max: number
  rest_seconds: number
}

type LinhaPlano = {
  days_per_week: number
  plan_days: Array<{
    id: string
    position: number
    weekday: number
    name: string
    focus: string
    plan_exercises: LinhaExercicioPlano[]
  }>
}

/** O plano ativo como o Supabase o devolve (linhas aninhadas, snake_case): terça e quinta. */
export const PLANO_LINHA: LinhaPlano = {
  days_per_week: 2,
  plan_days: [
    {
      id: 'dia-1',
      position: 1,
      weekday: 2,
      name: 'Empurrar',
      focus: 'Peito, ombros e tríceps',
      plan_exercises: [
        { id: 'pe-1-1', position: 1, exercise_key: 'supino-plano', user_exercise_id: null, sets: 4, reps_min: 6, reps_max: 8, rest_seconds: 90 },
        { id: 'pe-1-2', position: 2, exercise_key: 'press-militar', user_exercise_id: null, sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 90 },
        { id: 'pe-1-3', position: 3, exercise_key: 'extensoes-triceps', user_exercise_id: null, sets: 3, reps_min: 10, reps_max: 12, rest_seconds: 60 },
      ],
    },
    {
      id: 'dia-2',
      position: 2,
      weekday: 4,
      name: 'Puxar',
      focus: 'Costas, bíceps e abdominais',
      plan_exercises: [
        { id: 'pe-2-1', position: 1, exercise_key: 'remada-barra', user_exercise_id: null, sets: 4, reps_min: 6, reps_max: 8, rest_seconds: 90 },
        { id: 'pe-2-2', position: 2, exercise_key: 'rosca-direta', user_exercise_id: null, sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 60 },
        { id: 'pe-2-3', position: 3, exercise_key: 'prancha', user_exercise_id: null, sets: 3, reps_min: 30, reps_max: 45, rest_seconds: 45 },
      ],
    },
  ],
}

/** Hoje em AAAA-MM-DD (Lisboa), como a app calcula. */
export function hojeIso(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** Uma data a N dias de hoje (negativo = no passado). */
export function diasDeHoje(n: number): string {
  const [a, m, d] = hojeIso().split('-').map(Number) as [number, number, number]
  const data = new Date(Date.UTC(a, m - 1, d + n))
  return data.toISOString().slice(0, 10)
}

/**
 * Impede que os testes falem com o Supabase a sério: todos os pedidos de autenticação
 * recebem uma resposta falsa. Pedidos específicos podem ser sobrepostos com page.route.
 */
export async function simularServidorAuth(page: Page) {
  await page.route('**/auth/v1/**', (rota) => {
    const url = rota.request().url()
    if (url.includes('/logout')) return rota.fulfill({ status: 204 })
    if (url.includes('/user')) return rota.fulfill({ status: 200, json: sessaoFalsa().user })
    return rota.fulfill({ status: 200, json: {} })
  })
}

type SerieFalsa = { data: string; exercicioKey: string; numero: number; reps: number; pesoKg: number }

type OpcoesDados = {
  /** false = a conta ainda não fez o questionário inicial. */
  onboardingConcluido?: boolean
  /** true = o servidor recusa guardar o questionário. */
  falharAoGuardar?: boolean
  /** true = o servidor recusa marcar o treino. */
  falharAoMarcar?: boolean
  /** Quando a conta foi criada (por defeito, agora: a semana de arranque fica protegida). */
  criadoEm?: string
  treinos?: Array<{ data: string; planoDia?: string | null }>
  series?: SerieFalsa[]
  historico?: Array<{ exercicioKey: string; data: string; pesoKg: number; reps: number }>
  /** Identificadores das frases favoritas (as mais recentes primeiro). */
  favoritos?: string[]
  /** true = o servidor recusa guardar ou tirar favoritas. */
  falharAoFavoritar?: boolean
  /** true = a conta deu os dados do corpo no questionário (homem, 30 anos, 180 cm, 80 kg). */
  comCorpo?: boolean
  metas?: { calorias: number; proteinaG: number }
  comida?: Array<{ data: string; refeicao: string; nome: string; gramas: number | null; calorias: number; proteinaG: number }>
  /** As definições dos lembretes já guardadas. */
  lembretes?: { treino: boolean; emRisco: boolean; minutos: number }
  /** true = a conta já aceitou guardar dados de sono, peso e humor. */
  bemEstarConsentimento?: boolean
  /** Amigos: já aceitou partilhar com amigos (por omissão não). */
  socialConsentimento?: boolean
  amigos?: Array<Record<string, unknown>>
  pedidosRecebidos?: Array<Record<string, unknown>>
  /** Fim do teste grátis (por defeito, daqui a 7 dias). */
  testeAte?: string
  /** true = a visita guiada ainda não foi vista (por defeito já foi, para não tapar os outros testes). */
  comVisita?: boolean
}

/**
 * Simula a base de dados COM MEMÓRIA (perfil, plano, treinos e séries): o que o site guarda
 * volta a ser lido, mesmo depois de recarregar a página. Devolve o estado vivo para os testes espreitarem.
 */
export async function simularDados(page: Page, opcoes: OpcoesDados = {}) {
  const { falharAoGuardar = false, falharAoMarcar = false, falharAoFavoritar = false } = opcoes
  let favoritos = [...(opcoes.favoritos ?? [])]
  let onboardingConcluido = opcoes.onboardingConcluido ?? true
  const guardados: Array<{ p_profile: Record<string, unknown>; p_plan: { days: unknown[] } }> = []
  // O plano e os exercícios próprios têm memória: o que se cria volta a ser lido ao recarregar.
  const planoLinha: LinhaPlano = structuredClone(PLANO_LINHA)
  const proprios: Array<{ id: string; name: string; muscle_group: string; is_timed: boolean }> = []
  const adicoes: Array<Record<string, unknown>> = []
  const adicoesBiblioteca: Array<Record<string, unknown>> = []
  const atualizacoesDoPlano: Array<Record<string, unknown>> = []
  const trocasDoPlano: Array<Record<string, unknown>> = []
  const reordenacoes: Array<Record<string, unknown>> = []
  let contadorProprios = 0
  const treinos = (opcoes.treinos ?? []).map((t) => ({ data: t.data, planoDia: t.planoDia ?? null }))
  const series: SerieFalsa[] = [...(opcoes.series ?? [])]
  const notas: Array<{ data: string; exercicioKey: string; texto: string }> = []
  const pausas: string[] = []
  const historico = [...(opcoes.historico ?? [])]
  const criadoEm = opcoes.criadoEm ?? new Date().toISOString()

  const json = (rota: import('@playwright/test').Route, corpo: unknown, status = 200) =>
    rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) })
  const corpoDe = (rota: import('@playwright/test').Route): Record<string, unknown> =>
    (rota.request().postDataJSON() as Record<string, unknown> | null) ?? {}

  await page.route('**/rest/v1/profiles*', (rota) =>
    json(rota, {
      display_name: 'Teste',
      onboarding_completed_at: onboardingConcluido ? '2026-12-01T10:00:00+00:00' : null,
      created_at: criadoEm,
      goal: 'musculo',
      level: 'intermedio',
      days_per_week: 2,
      equipment: 'ginasio',
      session_minutes: 60,
      ...(opcoes.comCorpo ? { age: 30, height_cm: 180, weight_kg: '80.0', sex: 'masculino' } : {}),
    }),
  )
  await page.route('**/rest/v1/plans*', (rota) => json(rota, planoLinha))
  // Histórico de planos (meta de cada semana): um só plano, criado há muito tempo.
  await page.route(
    (url) => url.pathname.endsWith('/rest/v1/plans') && url.searchParams.get('select') === 'days_per_week,created_at',
    (rota) => json(rota, [{ days_per_week: planoLinha.days_per_week, created_at: '2026-01-01T00:00:00Z' }]),
  )
  await page.route('**/rest/v1/user_exercises*', (rota) => json(rota, proprios))
  await page.route('**/rest/v1/rpc/save_onboarding', (rota) => {
    guardados.push(rota.request().postDataJSON())
    if (falharAoGuardar) return json(rota, { code: 'XX000', message: 'erro' }, 500)
    onboardingConcluido = true // a partir daqui o perfil já aparece como concluído
    return json(rota, ID_FALSO)
  })

  await page.route('**/rest/v1/rpc/add_custom_exercise', (rota) => {
    const c = corpoDe(rota)
    adicoes.push(c)
    const dia = planoLinha.plan_days.find((d) => d.id === c.p_plan_day_id)
    if (!dia) return json(rota, { code: '22023', message: 'Dia de treino inválido' }, 400)
    if (dia.plan_exercises.length >= 12) {
      return json(rota, { code: '54000', message: 'Este dia já tem o máximo de 12 exercícios' }, 400)
    }
    contadorProprios += 1
    const id = `aaaaaaaa-0000-4000-8000-${String(contadorProprios).padStart(12, '0')}`
    proprios.push({
      id,
      name: String(c.p_name).trim(),
      muscle_group: String(c.p_group),
      is_timed: c.p_timed === true,
    })
    dia.plan_exercises.push({
      id: `pe-novo-${contadorProprios}`,
      position: Math.max(0, ...dia.plan_exercises.map((e) => e.position)) + 1,
      exercise_key: null,
      user_exercise_id: id,
      sets: Number(c.p_sets),
      reps_min: Number(c.p_reps_min),
      reps_max: Number(c.p_reps_max),
      rest_seconds: Number(c.p_rest),
    })
    return json(rota, id)
  })
  await page.route('**/rest/v1/rpc/add_library_exercise', (rota) => {
    const c = corpoDe(rota)
    adicoesBiblioteca.push(c)
    const dia = planoLinha.plan_days.find((d) => d.id === c.p_plan_day_id)
    if (!dia) return json(rota, { code: '22023', message: 'Dia de treino inválido' }, 400)
    if (dia.plan_exercises.some((e) => e.exercise_key === c.p_exercise_key)) {
      return json(rota, { code: '23505', message: 'Este exercício já está neste dia' }, 409)
    }
    if (dia.plan_exercises.length >= 12) {
      return json(rota, { code: '54000', message: 'Este dia já tem o máximo de 12 exercícios' }, 400)
    }
    contadorProprios += 1
    const id = `pe-biblioteca-${contadorProprios}`
    dia.plan_exercises.push({
      id,
      position: Math.max(0, ...dia.plan_exercises.map((e) => e.position)) + 1,
      exercise_key: String(c.p_exercise_key),
      user_exercise_id: null,
      sets: Number(c.p_sets),
      reps_min: Number(c.p_reps_min),
      reps_max: Number(c.p_reps_max),
      rest_seconds: Number(c.p_rest),
    })
    return json(rota, id)
  })
  await page.route('**/rest/v1/rpc/update_plan_exercise', (rota) => {
    const c = corpoDe(rota)
    atualizacoesDoPlano.push(c)
    for (const dia of planoLinha.plan_days) {
      const e = dia.plan_exercises.find((x) => x.id === c.p_plan_exercise_id)
      if (!e) continue
      e.sets = Number(c.p_sets)
      e.reps_min = Number(c.p_reps_min)
      e.reps_max = Number(c.p_reps_max)
      e.rest_seconds = Number(c.p_rest)
      return json(rota, true)
    }
    return json(rota, false)
  })
  await page.route('**/rest/v1/rpc/swap_plan_exercise', (rota) => {
    const c = corpoDe(rota)
    trocasDoPlano.push(c)
    for (const dia of planoLinha.plan_days) {
      const indice = dia.plan_exercises.findIndex((x) => x.id === c.p_plan_exercise_id)
      if (indice < 0) continue
      if (dia.plan_exercises.some((x) => x.exercise_key === c.p_new_key && x.id !== c.p_plan_exercise_id)) {
        return json(rota, { code: '23505', message: 'Este exercício já está neste dia' }, 409)
      }
      const antigo = dia.plan_exercises[indice]!
      contadorProprios += 1
      const id = `pe-troca-${contadorProprios}`
      dia.plan_exercises[indice] = {
        id,
        position: antigo.position,
        exercise_key: String(c.p_new_key),
        user_exercise_id: null,
        sets: Number(c.p_sets),
        reps_min: Number(c.p_reps_min),
        reps_max: Number(c.p_reps_max),
        rest_seconds: Number(c.p_rest),
      }
      return json(rota, id)
    }
    return json(rota, { code: '22023', message: 'Exercício do plano inválido' }, 400)
  })
  await page.route('**/rest/v1/rpc/reorder_plan_exercises', (rota) => {
    const c = corpoDe(rota)
    reordenacoes.push(c)
    const dia = planoLinha.plan_days.find((d) => d.id === c.p_plan_day_id)
    const ids = (c.p_ids as string[]) ?? []
    if (!dia || ids.length !== dia.plan_exercises.length) {
      return json(rota, { code: '22023', message: 'A lista de exercícios não corresponde ao dia' }, 400)
    }
    ids.forEach((id, i) => {
      const e = dia.plan_exercises.find((x) => x.id === id)
      if (e) e.position = i + 1
    })
    return json(rota, true)
  })
  await page.route('**/rest/v1/rpc/remove_plan_exercise', (rota) => {
    const alvo = String(corpoDe(rota).p_plan_exercise_id)
    for (const dia of planoLinha.plan_days) {
      const indice = dia.plan_exercises.findIndex((e) => e.id === alvo)
      if (indice < 0) continue
      if (dia.plan_exercises.length <= 1) {
        return json(rota, { code: '23514', message: 'Cada dia precisa de pelo menos 1 exercício' }, 400)
      }
      const [removida] = dia.plan_exercises.splice(indice, 1)
      if (removida?.user_exercise_id) {
        const temSeries = series.some((s) => s.exercicioKey === `u:${removida.user_exercise_id}`)
        if (!temSeries) {
          const pos = proprios.findIndex((p) => p.id === removida.user_exercise_id)
          if (pos >= 0) proprios.splice(pos, 1)
        }
      }
      return json(rota, true)
    }
    return json(rota, false)
  })

  await page.route('**/rest/v1/rpc/workout_summary', (rota) =>
    json(
      rota,
      treinos.map((t) => {
        const doDia = series.filter((s) => s.data === t.data)
        return {
          workout_date: t.data,
          plan_day: t.planoDia,
          exercises: new Set(doDia.map((s) => s.exercicioKey)).size,
          sets: doDia.length,
        }
      }),
    ),
  )
  await page.route('**/rest/v1/rpc/mark_workout', (rota) => {
    if (falharAoMarcar) return json(rota, { code: 'XX000', message: 'erro' }, 500)
    const c = corpoDe(rota)
    if (!treinos.some((t) => t.data === c.p_date)) {
      treinos.push({ data: String(c.p_date), planoDia: (c.p_plan_day as string | null) ?? null })
    }
    return json(rota, ID_FALSO)
  })
  await page.route('**/rest/v1/rpc/undo_workout', (rota) => {
    const data = String(corpoDe(rota).p_date)
    const indice = treinos.findIndex((t) => t.data === data)
    const temSeries = series.some((s) => s.data === data)
    if (indice < 0 || temSeries) return json(rota, false)
    treinos.splice(indice, 1)
    return json(rota, true)
  })
  await page.route('**/rest/v1/rpc/log_set', (rota) => {
    const c = corpoDe(rota)
    const data = String(c.p_date)
    if (!treinos.some((t) => t.data === data)) {
      treinos.push({ data, planoDia: (c.p_plan_day as string | null) ?? null })
    }
    const nova: SerieFalsa = {
      data,
      exercicioKey: String(c.p_exercise_key),
      numero: Number(c.p_set_number),
      reps: Number(c.p_reps),
      pesoKg: Number(c.p_weight_kg),
    }
    const existente = series.findIndex(
      (s) => s.data === data && s.exercicioKey === nova.exercicioKey && s.numero === nova.numero,
    )
    if (existente >= 0) series[existente] = nova
    else series.push(nova)
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/delete_set', (rota) => {
    const c = corpoDe(rota)
    const indice = series.findIndex(
      (s) => s.data === c.p_date && s.exercicioKey === c.p_exercise_key && s.numero === c.p_set_number,
    )
    if (indice >= 0) series.splice(indice, 1)
    return json(rota, indice >= 0)
  })
  await page.route('**/rest/v1/rpc/day_logs', (rota) => {
    const data = String(corpoDe(rota).p_date)
    return json(
      rota,
      series
        .filter((s) => s.data === data)
        .map((s) => ({ exercise_key: s.exercicioKey, set_number: s.numero, reps: s.reps, weight_kg: s.pesoKg })),
    )
  })
  await page.route('**/rest/v1/rpc/exercise_history', (rota) => {
    const chaves = (corpoDe(rota).p_keys as string[]) ?? []
    return json(
      rota,
      historico
        .filter((p) => chaves.includes(p.exercicioKey))
        .map((p) => ({ exercise_key: p.exercicioKey, workout_date: p.data, best_weight: p.pesoKg, best_reps: p.reps })),
    )
  })

  await page.route('**/rest/v1/rpc/last_sets', (rota) => {
    const c = corpoDe(rota)
    const chaves = (c.p_keys as string[]) ?? []
    const antes = String(c.p_before)
    const linhas = []
    for (const chave of chaves) {
      const doExercicio = series.filter((s) => s.exercicioKey === chave && s.data < antes)
      const ultima = doExercicio.map((s) => s.data).sort().pop()
      for (const s of doExercicio.filter((x) => x.data === ultima)) {
        linhas.push({ exercise_key: s.exercicioKey, workout_date: s.data, set_number: s.numero, reps: s.reps, weight_kg: s.pesoKg })
      }
    }
    return json(rota, linhas)
  })

  // A melhor carga de cada exercício em cada treino (só com carga): o histórico + o que se registar na sessão.
  await page.route('**/rest/v1/rpc/weight_history', (rota) => {
    const melhores = new Map<string, { exercicioKey: string; data: string; pesoKg: number; reps: number }>()
    const considerar = (p: { exercicioKey: string; data: string; pesoKg: number; reps: number }) => {
      if (!(p.pesoKg > 0)) return
      const chave = `${p.exercicioKey}|${p.data}`
      const atual = melhores.get(chave)
      if (!atual || p.pesoKg > atual.pesoKg) melhores.set(chave, p)
    }
    historico.forEach(considerar)
    series.forEach((s) => considerar({ exercicioKey: s.exercicioKey, data: s.data, pesoKg: s.pesoKg, reps: s.reps }))
    return json(
      rota,
      [...melhores.values()].map((p) => ({
        exercise_key: p.exercicioKey,
        workout_date: p.data,
        best_weight: p.pesoKg,
        best_reps: p.reps,
      })),
    )
  })

  // Notas por exercício e dia (Fase 3) e séries por músculo (vazio: o cálculo é testado nos testes unitários e de SQL).
  await page.route('**/rest/v1/rpc/save_exercise_note', (rota) => {
    const c = corpoDe(rota)
    const data = String(c.p_date)
    const chave = String(c.p_exercise_key)
    const texto = String(c.p_note ?? '').trim()
    const i = notas.findIndex((n) => n.data === data && n.exercicioKey === chave)
    if (i >= 0) notas.splice(i, 1)
    if (texto !== '') notas.push({ data, exercicioKey: chave, texto })
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/day_notes', (rota) => {
    const data = String(corpoDe(rota).p_date)
    return json(
      rota,
      notas.filter((n) => n.data === data).map((n) => ({ exercise_key: n.exercicioKey, note: n.texto })),
    )
  })
  await page.route('**/rest/v1/rpc/last_notes', (rota) => {
    const c = corpoDe(rota)
    const chaves = (c.p_keys as string[]) ?? []
    const antes = String(c.p_before)
    const linhas = []
    for (const chave of chaves) {
      const ultima = notas
        .filter((n) => n.exercicioKey === chave && n.data < antes)
        .sort((a, b) => b.data.localeCompare(a.data))[0]
      if (ultima) linhas.push({ exercise_key: chave, note_date: ultima.data, note: ultima.texto })
    }
    return json(rota, linhas)
  })
  // Semana de pausa do streak (Fase 4): a semana em curso é a de hoje em Lisboa.
  const segundaDeHoje = () => {
    const h = hojeIso()
    const d = new Date(h + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
    return d.toISOString().slice(0, 10)
  }
  await page.route('**/rest/v1/rpc/my_pauses', (rota) => json(rota, pausas.map((p) => ({ week_start: p }))))
  await page.route('**/rest/v1/rpc/declare_pause', (rota) => {
    const semana = segundaDeHoje()
    if (!pausas.includes(semana)) pausas.push(semana)
    return json(rota, semana)
  })
  await page.route('**/rest/v1/rpc/cancel_pause', (rota) => {
    const i = pausas.indexOf(segundaDeHoje())
    if (i >= 0) pausas.splice(i, 1)
    return json(rota, i >= 0)
  })
  await page.route('**/rest/v1/rpc/weekly_muscle_sets', (rota) => json(rota, []))

  await page.route('**/rest/v1/favorite_quotes*', (rota) => json(rota, favoritos.map((id) => ({ quote_id: id }))))
  await page.route('**/rest/v1/rpc/add_favorite_quote', (rota) => {
    if (falharAoFavoritar) return json(rota, { code: 'XX000', message: 'erro' }, 500)
    const id = String(corpoDe(rota).p_quote_id)
    if (!favoritos.includes(id)) favoritos = [id, ...favoritos]
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/remove_favorite_quote', (rota) => {
    if (falharAoFavoritar) return json(rota, { code: 'XX000', message: 'erro' }, 500)
    const id = String(corpoDe(rota).p_quote_id)
    const existia = favoritos.includes(id)
    favoritos = favoritos.filter((f) => f !== id)
    return json(rota, existia)
  })

  // Nutrição: metas e comida têm memória (o que se guarda volta a ser lido ao recarregar).
  let metas = opcoes.metas ?? null
  const comida = (opcoes.comida ?? []).map((c, i) => ({ id: `comida-inicial-${i}`, ...c }))
  let contadorComida = 0
  await page.route('**/rest/v1/nutrition_goals*', (rota) =>
    json(rota, metas ? { calories: metas.calorias, protein_g: metas.proteinaG } : null),
  )
  await page.route('**/rest/v1/rpc/save_nutrition_goals', (rota) => {
    const c = corpoDe(rota)
    metas = { calorias: Number(c.p_calories), proteinaG: Number(c.p_protein) }
    return json(rota, null)
  })
  await page.route('**/rest/v1/food_logs*', (rota) => {
    const filtro = new URL(rota.request().url()).searchParams.get('log_date') ?? ''
    // «Recentes»: log_date=gte.<dia>, do mais recente para o mais antigo; o dia: log_date=eq.<dia>.
    const desde = filtro.startsWith('gte.') ? filtro.slice(4) : null
    const dia = filtro.replace('eq.', '')
    return json(
      rota,
      (desde ? [...comida].reverse() : comida)
        .filter((c) => (desde ? c.data >= desde : c.data === dia))
        .map((c) => ({
          id: c.id, log_date: c.data, meal: c.refeicao, name: c.nome, grams: c.gramas, calories: c.calorias, protein_g: c.proteinaG,
        })),
    )
  })
  await page.route('**/rest/v1/rpc/add_food_log', (rota) => {
    const c = corpoDe(rota)
    contadorComida += 1
    comida.push({
      id: `comida-${contadorComida}`,
      data: String(c.p_date),
      refeicao: String(c.p_meal),
      nome: String(c.p_name),
      gramas: (c.p_grams as number | null) ?? null,
      calorias: Number(c.p_calories),
      proteinaG: Number(c.p_protein),
    })
    return json(rota, `comida-${contadorComida}`)
  })
  await page.route('**/rest/v1/rpc/delete_food_log', (rota) => {
    const indice = comida.findIndex((c) => c.id === corpoDe(rota).p_id)
    if (indice >= 0) comida.splice(indice, 1)
    return json(rota, indice >= 0)
  })

  // Lembretes: definições e telemóveis têm memória; a função de servidor "lembretes" é simulada.
  let lembretes = opcoes.lembretes ?? null
  const subscricoes: Array<{ endpoint: string; p256dh: string; auth: string }> = []
  const chamadasDaFuncao: string[] = []
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }
  let deitar = { ativo: false, minutos: 23 * 60 }
  await page.route('**/rest/v1/reminder_settings*', (rota) =>
    json(rota, {
      training: lembretes?.treino ?? true,
      at_risk: lembretes?.emRisco ?? true,
      minute_of_day: lembretes?.minutos ?? 1050,
      bedtime: deitar.ativo,
      bedtime_minute: deitar.minutos,
    }),
  )
  await page.route('**/rest/v1/rpc/save_bedtime_reminder', (rota) => {
    const c = corpoDe(rota)
    deitar = { ativo: c.p_enabled === true, minutos: Number(c.p_minute) }
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/save_reminder_settings', (rota) => {
    const c = corpoDe(rota)
    lembretes = { treino: c.p_training === true, emRisco: c.p_at_risk === true, minutos: Number(c.p_minute) }
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/save_push_subscription', (rota) => {
    const c = corpoDe(rota)
    const sub = { endpoint: String(c.p_endpoint), p256dh: String(c.p_p256dh), auth: String(c.p_auth) }
    const i = subscricoes.findIndex((s) => s.endpoint === sub.endpoint)
    if (i >= 0) subscricoes[i] = sub
    else subscricoes.push(sub)
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/remove_push_subscription', (rota) => {
    const i = subscricoes.findIndex((s) => s.endpoint === corpoDe(rota).p_endpoint)
    if (i >= 0) subscricoes.splice(i, 1)
    return json(rota, i >= 0)
  })
  // Bem-estar (sono, corpo, diário) e teste grátis: têm memória
  const bemEstar = {
    consentimento: opcoes.bemEstarConsentimento ?? false,
    sono: [] as Array<Record<string, unknown>>,
    corpo: [] as Array<Record<string, unknown>>,
    diario: [] as Array<Record<string, unknown>>,
  }
  const testeAte = opcoes.testeAte ?? new Date(Date.now() + 7 * 86_400_000).toISOString()
  const porDataDesc = (linhas: Array<Record<string, unknown>>, campo: string) =>
    [...linhas].sort((a, b) => String(b[campo]).localeCompare(String(a[campo])))
  await page.route('**/rest/v1/rpc/my_access', (rota) =>
    json(rota, { trial_ends_at: testeAte, paywall_active: false, has_access: true, wellbeing_consent: bemEstar.consentimento }),
  )
  await page.route('**/rest/v1/rpc/give_wellbeing_consent', (rota) => {
    bemEstar.consentimento = true
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/withdraw_wellbeing', (rota) => {
    bemEstar.consentimento = false
    bemEstar.sono.length = bemEstar.corpo.length = bemEstar.diario.length = 0
    return json(rota, null)
  })
  await page.route('**/rest/v1/sleep_logs*', (rota) => json(rota, porDataDesc(bemEstar.sono, 'sleep_date')))
  await page.route('**/rest/v1/body_logs*', (rota) => json(rota, porDataDesc(bemEstar.corpo, 'log_date')))
  await page.route('**/rest/v1/journal_logs*', (rota) => json(rota, porDataDesc(bemEstar.diario, 'log_date')))
  await page.route('**/rest/v1/rpc/save_sleep', (rota) => {
    const c = corpoDe(rota)
    const [hb, mb] = String(c.p_bed).split(':').map(Number)
    const [hw, mw] = String(c.p_wake).split(':').map(Number)
    const minutos = ((hw! * 60 + mw!) - (hb! * 60 + mb!) + 1440) % 1440
    bemEstar.sono = bemEstar.sono.filter((s) => s.sleep_date !== c.p_date)
    bemEstar.sono.push({ sleep_date: c.p_date, bedtime: `${c.p_bed}:00`, wake_time: `${c.p_wake}:00`, minutes: minutos, quality: c.p_quality })
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/save_body', (rota) => {
    const c = corpoDe(rota)
    bemEstar.corpo = bemEstar.corpo.filter((s) => s.log_date !== c.p_date)
    bemEstar.corpo.push({ log_date: c.p_date, weight_kg: String(c.p_weight), waist_cm: c.p_waist === null ? null : String(c.p_waist) })
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/save_journal', (rota) => {
    const c = corpoDe(rota)
    bemEstar.diario = bemEstar.diario.filter((s) => s.log_date !== c.p_date)
    bemEstar.diario.push({ log_date: c.p_date, energy: c.p_energy, mood: c.p_mood, note: c.p_note })
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/delete_wellbeing_entry', (rota) => {
    const c = corpoDe(rota)
    const [lista, campo] =
      c.p_kind === 'sono' ? ([bemEstar.sono, 'sleep_date'] as const) : c.p_kind === 'corpo' ? ([bemEstar.corpo, 'log_date'] as const) : ([bemEstar.diario, 'log_date'] as const)
    const i = lista.findIndex((l) => l[campo] === c.p_date)
    if (i >= 0) lista.splice(i, 1)
    return json(rota, i >= 0)
  })

  // Amigos e desafios (Fase 6): simulação com memória, só o necessário para o ecrã.
  const social = {
    consentimento: opcoes.socialConsentimento ?? false,
    codigo: 'ABCD2345',
    amigos: [...(opcoes.amigos ?? [])] as Array<Record<string, unknown>>,
    recebidos: [...(opcoes.pedidosRecebidos ?? [])] as Array<Record<string, unknown>>,
    enviados: [] as Array<Record<string, unknown>>,
    desafios: [] as Array<Record<string, unknown>>,
    pedidos: [] as string[],
  }
  await page.route('**/rest/v1/rpc/my_social', (rota) =>
    json(
      rota,
      social.consentimento
        ? { consent: true, code: social.codigo, friends: social.amigos, received: social.recebidos, sent: social.enviados }
        : { consent: false },
    ),
  )
  await page.route('**/rest/v1/rpc/my_challenges', (rota) => json(rota, social.desafios))
  await page.route('**/rest/v1/rpc/give_social_consent', (rota) => {
    social.consentimento = true
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/request_friend', (rota) => {
    const codigo = String(corpoDe(rota).p_code)
    social.pedidos.push(codigo)
    if (codigo.toUpperCase() !== 'QWER2345') return json(rota, 'nao-encontrado')
    social.enviados.push({ id: 'pedido-1', name: 'Diogo' })
    return json(rota, 'enviado')
  })
  await page.route('**/rest/v1/rpc/respond_friend_request', (rota) => {
    const c = corpoDe(rota)
    const i = social.recebidos.findIndex((p) => p.id === c.p_id)
    if (i < 0) return json(rota, false)
    const [p] = social.recebidos.splice(i, 1)
    if (c.p_accept) social.amigos.push({ id: p!.id, name: p!.name, week_days: 0, month_days: 0, week_goal: null })
    return json(rota, true)
  })
  await page.route('**/rest/v1/rpc/create_challenge', (rota) => {
    const c = corpoDe(rota)
    social.desafios.push({
      id: 'desafio-1', name: c.p_name, start: c.p_start, end: c.p_end, mine: true, status: 'joined', owner_name: 'Tu',
      members: [{ name: 'Tu', me: true, days: 0 }],
    })
    return json(rota, 'desafio-1')
  })

  // Privacidade: exportar, apagar corpo, apagar conta
  const pedidosDePrivacidade: string[] = []
  await page.route('**/rest/v1/rpc/export_my_data', (rota) => {
    pedidosDePrivacidade.push('exportar')
    return json(rota, { exportado_em: '2026-12-01T10:00:00Z', perfil: { display_name: 'Teste' }, treinos: [] })
  })
  await page.route('**/rest/v1/rpc/delete_body_data', (rota) => {
    pedidosDePrivacidade.push('corpo')
    return json(rota, null)
  })
  await page.route('**/rest/v1/rpc/delete_my_account', (rota) => {
    pedidosDePrivacidade.push('conta')
    return json(rota, null)
  })
  // Sugestões: as 5 primeiras são aceites; a 6.ª é recusada pelo limite do dia (como no servidor).
  const sugestoes: Array<Record<string, unknown>> = []
  await page.route('**/functions/v1/sugestoes', (rota) => {
    if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors })
    const pronto = (status: number, corpo: unknown) =>
      rota.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })
    if (sugestoes.length >= 5) return pronto(429, { erro: 'Já enviaste 5 mensagens hoje. Tenta amanhã.' })
    sugestoes.push(corpoDe(rota))
    return pronto(200, { ok: true })
  })
  await page.route('**/functions/v1/lembretes', (rota) => {
    if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors })
    const acao = String(corpoDe(rota).acao)
    chamadasDaFuncao.push(acao)
    const corpo = acao === 'chave' ? { chave: 'B'.repeat(87) } : { enviadas: subscricoes.length, removidas: 0, falhadas: 0 }
    return rota.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })
  })

  return {
    sugestoes,
    bemEstar,
    social,
    pedidosDePrivacidade,
    subscricoes,
    chamadasDaFuncao,
    lembretesAtuais: () => lembretes,
    deitarAtual: () => deitar,
    comida,
    metasAtuais: () => metas,
    guardados,
    treinos,
    series,
    proprios,
    adicoesBiblioteca,
    atualizacoesDoPlano,
    trocasDoPlano,
    reordenacoes,
    adicoes,
    planoLinha,
    /** As favoritas neste momento (lê-se sempre o valor atual). */
    favoritosAtuais: () => [...favoritos],
  }
}

/** Abre o site já com a sessão iniciada (sem passar pelo ecrã de entrada). */
export async function entrarComoUtilizador(page: Page, opcoes: OpcoesDados = {}) {
  await simularServidorAuth(page)
  const dados = await simularDados(page, opcoes)
  await page.addInitScript(
    ([chave, valor, semVisita]) => {
      // Só semeia uma vez por separador, para não repor a sessão depois de terminar sessão.
      if (!sessionStorage.getItem('__semeado')) {
        localStorage.setItem(chave as string, valor as string)
        // A visita guiada tapava os ecrãs dos outros testes: por omissão já foi vista.
        if (semVisita === '1') localStorage.setItem('no-excuses:visita-guiada', '1')
        sessionStorage.setItem('__semeado', '1')
      }
    },
    [`sb-${REF_PROJETO}-auth-token`, JSON.stringify(sessaoFalsa()), opcoes.comVisita ? '0' : '1'],
  )
  return dados
}
