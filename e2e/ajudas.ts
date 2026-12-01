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

/** Abre o site já com a sessão iniciada (sem passar pelo ecrã de entrada). */
export async function entrarComoUtilizador(page: Page) {
  await simularServidorAuth(page)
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
}
