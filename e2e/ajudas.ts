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

/** O plano ativo como o Supabase o devolve (linhas aninhadas, snake_case): terça e quinta. */
export const PLANO_LINHA = {
  days_per_week: 2,
  plan_days: [
    {
      position: 1,
      weekday: 2,
      name: 'Empurrar',
      focus: 'Peito, ombros e tríceps',
      plan_exercises: [
        { position: 1, exercise_key: 'supino-plano', sets: 4, reps_min: 6, reps_max: 8, rest_seconds: 90 },
        { position: 2, exercise_key: 'press-militar', sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 90 },
        { position: 3, exercise_key: 'extensoes-triceps', sets: 3, reps_min: 10, reps_max: 12, rest_seconds: 60 },
      ],
    },
    {
      position: 2,
      weekday: 4,
      name: 'Puxar',
      focus: 'Costas, bíceps e abdominais',
      plan_exercises: [
        { position: 1, exercise_key: 'remada-barra', sets: 4, reps_min: 6, reps_max: 8, rest_seconds: 90 },
        { position: 2, exercise_key: 'rosca-direta', sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 60 },
        { position: 3, exercise_key: 'prancha', sets: 3, reps_min: 30, reps_max: 45, rest_seconds: 45 },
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
}

/**
 * Simula a base de dados COM MEMÓRIA (perfil, plano, treinos e séries): o que o site guarda
 * volta a ser lido, mesmo depois de recarregar a página. Devolve o estado vivo para os testes espreitarem.
 */
export async function simularDados(page: Page, opcoes: OpcoesDados = {}) {
  const { onboardingConcluido = true, falharAoGuardar = false, falharAoMarcar = false } = opcoes
  const guardados: Array<{ p_profile: Record<string, unknown>; p_plan: { days: unknown[] } }> = []
  const treinos = (opcoes.treinos ?? []).map((t) => ({ data: t.data, planoDia: t.planoDia ?? null }))
  const series: SerieFalsa[] = [...(opcoes.series ?? [])]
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
    }),
  )
  await page.route('**/rest/v1/plans*', (rota) => json(rota, PLANO_LINHA))
  await page.route('**/rest/v1/rpc/save_onboarding', (rota) => {
    guardados.push(rota.request().postDataJSON())
    if (falharAoGuardar) return json(rota, { code: 'XX000', message: 'erro' }, 500)
    return json(rota, ID_FALSO)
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

  return { guardados, treinos, series }
}

/** Abre o site já com a sessão iniciada (sem passar pelo ecrã de entrada). */
export async function entrarComoUtilizador(page: Page, opcoes: OpcoesDados = {}) {
  await simularServidorAuth(page)
  const dados = await simularDados(page, opcoes)
  await page.addInitScript(
    ([chave, valor]) => {
      // Só semeia uma vez por separador, para não repor a sessão depois de terminar sessão.
      if (!sessionStorage.getItem('__semeado')) {
        localStorage.setItem(chave as string, valor as string)
        sessionStorage.setItem('__semeado', '1')
      }
    },
    [`sb-${REF_PROJETO}-auth-token`, JSON.stringify(sessaoFalsa())],
  )
  return dados
}
