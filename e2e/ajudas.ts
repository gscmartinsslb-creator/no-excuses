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

type OpcoesDados = {
  /** false = a conta ainda não fez o questionário inicial. */
  onboardingConcluido?: boolean
  /** true = o servidor recusa guardar o questionário. */
  falharAoGuardar?: boolean
}

/** Simula a base de dados (perfil, plano e guardar o questionário). Devolve o que foi enviado. */
export async function simularDados(page: Page, opcoes: OpcoesDados = {}) {
  const { onboardingConcluido = true, falharAoGuardar = false } = opcoes
  const guardados: Array<{ p_profile: Record<string, unknown>; p_plan: { days: unknown[] } }> = []

  await page.route('**/rest/v1/profiles*', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'application/json',
      json: {
        display_name: 'Teste',
        onboarding_completed_at: onboardingConcluido ? '2026-12-01T10:00:00+00:00' : null,
      },
    }),
  )
  await page.route('**/rest/v1/plans*', (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', json: PLANO_LINHA }),
  )
  await page.route('**/rest/v1/rpc/save_onboarding', (rota) => {
    guardados.push(rota.request().postDataJSON())
    if (falharAoGuardar) {
      return rota.fulfill({ status: 500, contentType: 'application/json', json: { code: 'XX000', message: 'erro' } })
    }
    return rota.fulfill({ status: 200, contentType: 'application/json', json: ID_FALSO })
  })

  return { guardados }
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
