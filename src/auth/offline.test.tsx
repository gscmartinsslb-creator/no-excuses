import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, type AuthApi } from './AuthProvider'
import { useAuth } from './contexto'
import { CHAVE_DA_SESSAO } from '../lib/supabase'
import { registarServiceWorker } from '../lib/serviceWorker'
import { eErroDeLigacao, lerSessaoGuardada } from './sessaoGuardada'

const sessao = {
  access_token: 'a',
  refresh_token: 'r',
  user: { id: 'u1', email: 'ana@exemplo.pt', user_metadata: { display_name: 'Ana' } },
}

beforeEach(() => localStorage.clear())
afterEach(() => localStorage.clear())

describe('lerSessaoGuardada', () => {
  it('lê a sessão que o Supabase deixou guardada', () => {
    localStorage.setItem(CHAVE_DA_SESSAO, JSON.stringify(sessao))
    expect(lerSessaoGuardada()?.user.email).toBe('ana@exemplo.pt')
  })

  it('a chave é a do projeto Supabase', () => {
    expect(CHAVE_DA_SESSAO).toBe('sb-vlepdmkmwaejmnpfhvnh-auth-token')
  })

  it.each([
    ['nada guardado', null],
    ['texto que não é JSON', '{x'],
    ['um número', '5'],
    ['sem tokens', JSON.stringify({ user: sessao.user })],
    ['sem utilizador', JSON.stringify({ access_token: 'a', refresh_token: 'r' })],
    ['utilizador sem email', JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id: 'u' } })],
  ])('devolve null com %s', (_n, valor) => {
    if (valor !== null) localStorage.setItem(CHAVE_DA_SESSAO, valor)
    expect(lerSessaoGuardada()).toBeNull()
  })

  it('eErroDeLigacao só reconhece o erro de ligação do Supabase', () => {
    expect(eErroDeLigacao({ name: 'AuthRetryableFetchError' })).toBe(true)
    expect(eErroDeLigacao({ name: 'AuthApiError' })).toBe(false)
    expect(eErroDeLigacao(null)).toBe(false)
    expect(eErroDeLigacao('x')).toBe(false)
  })
})

describe('AuthProvider sem internet', () => {
  function Estado() {
    const { estado } = useAuth()
    return <p>{estado.tipo === 'autenticado' ? `autenticado:${estado.email}` : estado.tipo}</p>
  }

  function apiCom(resposta: { data: { session: unknown }; error: unknown }): AuthApi {
    return {
      getSession: vi.fn().mockResolvedValue(resposta),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    } as unknown as AuthApi
  }

  const abrir = (api: AuthApi) =>
    render(
      <AuthProvider api={api}>
        <Estado />
      </AuthProvider>,
    )

  it('sem rede e com o acesso expirado, abre com a sessão guardada', async () => {
    localStorage.setItem(CHAVE_DA_SESSAO, JSON.stringify(sessao))
    abrir(apiCom({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }))
    expect(await screen.findByText('autenticado:ana@exemplo.pt')).toBeInTheDocument()
  })

  it('sem rede mas sem nada guardado, mostra o ecrã de entrada', async () => {
    abrir(apiCom({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }))
    expect(await screen.findByText('sem-sessao')).toBeInTheDocument()
  })

  it('se NÃO é um erro de ligação (sessão inválida), nunca se usa a guardada', async () => {
    localStorage.setItem(CHAVE_DA_SESSAO, JSON.stringify(sessao))
    abrir(apiCom({ data: { session: null }, error: { name: 'AuthApiError' } }))
    expect(await screen.findByText('sem-sessao')).toBeInTheDocument()
  })

  it('sem erro e sem sessão (terminou sessão), mostra o ecrã de entrada mesmo que haja lixo guardado', async () => {
    localStorage.setItem(CHAVE_DA_SESSAO, JSON.stringify(sessao))
    abrir(apiCom({ data: { session: null }, error: null }))
    expect(await screen.findByText('sem-sessao')).toBeInTheDocument()
  })

  it('com sessão válida usa a do Supabase', async () => {
    abrir(apiCom({ data: { session: { ...sessao, user: { ...sessao.user, email: 'rui@exemplo.pt' } } }, error: null }))
    expect(await screen.findByText('autenticado:rui@exemplo.pt')).toBeInTheDocument()
  })
})

describe('registarServiceWorker', () => {
  const servico = () => ({ register: vi.fn().mockResolvedValue({}) }) as unknown as ServiceWorkerContainer & { register: ReturnType<typeof vi.fn> }

  it('só regista na versão publicada (não em desenvolvimento)', () => {
    const s = servico()
    registarServiceWorker(false, s)
    expect(s.register).not.toHaveBeenCalled()
  })

  it('regista o sw.js relativo ao site', () => {
    const s = servico()
    registarServiceWorker(true, s)
    expect(s.register).toHaveBeenCalledWith('./sw.js')
  })

  it('sem suporte do browser não faz nada nem rebenta', () => {
    expect(() => registarServiceWorker(true, undefined)).not.toThrow()
  })

  it('se o registo falhar, a app não é afetada', async () => {
    const s = servico()
    s.register.mockRejectedValue(new Error('bloqueado'))
    expect(() => registarServiceWorker(true, s)).not.toThrow()
    await Promise.resolve()
  })
})