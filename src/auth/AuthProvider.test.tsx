import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider, type AuthApi } from './AuthProvider'
import { useAuth } from './contexto'

function sessao(extra: { email?: string; nome?: unknown } = {}): Session {
  return {
    user: {
      email: extra.email ?? 'ana@exemplo.pt',
      user_metadata: extra.nome === undefined ? {} : { display_name: extra.nome },
    },
  } as unknown as Session
}

function montar(sessaoInicial: Session | null = null) {
  let aviso: (evento: AuthChangeEvent, s: Session | null) => void = () => {}
  const subscription = { unsubscribe: vi.fn() }
  const mocks = {
    getSession: vi.fn().mockResolvedValue({ data: { session: sessaoInicial }, error: null }),
    onAuthStateChange: vi.fn((callback: typeof aviso) => {
      aviso = callback
      return { data: { subscription } }
    }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signUp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
    resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
  const api = mocks as unknown as AuthApi
  const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider api={api}>{children}</AuthProvider>
  const hook = renderHook(() => useAuth(), { wrapper })
  return { ...hook, mocks, subscription, emitir: (e: AuthChangeEvent, s: Session | null) => aviso(e, s) }
}

describe('estado da sessão', () => {
  it('começa a carregar e fica sem sessão quando não há ninguém autenticado', async () => {
    const { result } = montar(null)
    expect(result.current.estado.tipo).toBe('a-carregar')
    await waitFor(() => expect(result.current.estado.tipo).toBe('sem-sessao'))
  })

  it('reconhece uma sessão guardada, com nome e email', async () => {
    const { result } = montar(sessao({ nome: 'Ana' }))
    await waitFor(() =>
      expect(result.current.estado).toEqual({ tipo: 'autenticado', nome: 'Ana', email: 'ana@exemplo.pt' }),
    )
  })

  it('aceita contas sem nome', async () => {
    const { result } = montar(sessao({ nome: '   ' }))
    await waitFor(() => expect(result.current.estado).toMatchObject({ tipo: 'autenticado', nome: null }))
  })

  it('ignora um nome que não seja texto', async () => {
    const { result } = montar(sessao({ nome: 123 }))
    await waitFor(() => expect(result.current.estado).toMatchObject({ tipo: 'autenticado', nome: null }))
  })

  it('acompanha entradas e saídas', async () => {
    const { result, emitir } = montar(null)
    await waitFor(() => expect(result.current.estado.tipo).toBe('sem-sessao'))

    act(() => emitir('SIGNED_IN', sessao({ nome: 'Rui' })))
    expect(result.current.estado).toMatchObject({ tipo: 'autenticado', nome: 'Rui' })

    act(() => emitir('SIGNED_OUT', null))
    expect(result.current.estado.tipo).toBe('sem-sessao')
  })

  it('abre o ecrã de nova palavra-passe depois do link de recuperação', async () => {
    const { result, emitir } = montar(null)
    await waitFor(() => expect(result.current.estado.tipo).toBe('sem-sessao'))

    act(() => emitir('PASSWORD_RECOVERY', sessao()))
    expect(result.current.estado.tipo).toBe('recuperar-senha')

    let resposta: unknown
    await act(async () => {
      resposta = await result.current.definirNovaSenha('segredo123')
    })
    expect(resposta).toEqual({ ok: true })
    expect(result.current.estado.tipo).toBe('autenticado')
  })

  it('deixa de ouvir o Supabase quando sai do ecrã', async () => {
    const { unmount, subscription } = montar(null)
    unmount()
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1)
  })
})

describe('entrar', () => {
  it('limpa espaços do email e envia a palavra-passe tal como está', async () => {
    const { result, mocks } = montar()
    await act(async () => {
      await result.current.entrar('  ana@exemplo.pt ', ' segredo 123 ')
    })
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@exemplo.pt', password: ' segredo 123 ' })
  })

  it('traduz o erro de credenciais', async () => {
    const { result, mocks } = montar()
    mocks.signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials', message: 'x' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.entrar('ana@exemplo.pt', 'errada123')
    })
    expect(resposta).toEqual({ ok: false, erro: 'Email ou palavra-passe incorretos.' })
  })

  it('trata uma falha de rede sem rebentar', async () => {
    const { result, mocks } = montar()
    mocks.signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'))
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.entrar('ana@exemplo.pt', 'segredo123')
    })
    expect(resposta).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
  })
})

describe('registar', () => {
  it('envia o nome e o convite como metadados e pede confirmação por email', async () => {
    const { result, mocks } = montar()
    let resposta: { ok: boolean; mensagem?: string } | undefined
    await act(async () => {
      resposta = await result.current.registar({
        email: ' ana@exemplo.pt ',
        senha: 'segredo123',
        nome: ' Ana ',
        convite: ' ABC12345 ',
      })
    })
    expect(mocks.signUp).toHaveBeenCalledTimes(1)
    const pedido = mocks.signUp.mock.calls[0]?.[0]
    expect(pedido.email).toBe('ana@exemplo.pt')
    expect(pedido.password).toBe('segredo123')
    expect(pedido.options.data).toEqual({ display_name: 'Ana', invite_code: 'ABC12345' })
    expect(typeof pedido.options.emailRedirectTo).toBe('string')
    expect(resposta?.ok).toBe(true)
    expect(resposta?.mensagem).toMatch(/ana@exemplo\.pt/)
  })

  it('traduz a recusa de um convite inválido', async () => {
    const { result, mocks } = montar()
    mocks.signUp.mockResolvedValue({ data: {}, error: { code: 'P0001', message: 'Convite inválido ou expirado' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.registar({ email: 'a@b.pt', senha: 'segredo123', nome: 'A', convite: 'errado1' })
    })
    expect(resposta).toMatchObject({ ok: false, erro: expect.stringMatching(/Convite inválido/) })
  })
})

describe('recuperar e sair', () => {
  it('dá a mesma resposta exista ou não o email', async () => {
    const { result, mocks } = montar()
    let resposta: { ok: boolean; mensagem?: string } | undefined
    await act(async () => {
      resposta = await result.current.pedirRecuperacao('  ana@exemplo.pt ')
    })
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith('ana@exemplo.pt', expect.objectContaining({ redirectTo: expect.any(String) }))
    expect(resposta?.mensagem).toMatch(/Se existir uma conta/)
  })

  it('avisa quando há emails a mais', async () => {
    const { result, mocks } = montar()
    mocks.resetPasswordForEmail.mockResolvedValue({ data: {}, error: { code: 'over_email_send_rate_limit', message: 'x' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.pedirRecuperacao('ana@exemplo.pt')
    })
    expect(resposta).toMatchObject({ ok: false, erro: expect.stringMatching(/emails a mais/) })
  })

  it('termina a sessão', async () => {
    const { result, mocks } = montar(sessao())
    await waitFor(() => expect(result.current.estado.tipo).toBe('autenticado'))
    await act(async () => {
      await result.current.sair()
    })
    expect(mocks.signOut).toHaveBeenCalledTimes(1)
    // Só neste aparelho: sair no PC não pode tirar a sessão do telemóvel.
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })
})

describe('email por confirmar', () => {
  it('ao entrar, marca a conta como por confirmar', async () => {
    const { result, mocks } = montar()
    mocks.signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'email_not_confirmed', message: 'x' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.entrar('ana@exemplo.pt', 'segredo123')
    })
    expect(resposta).toEqual({ ok: false, erro: expect.stringMatching(/confirmaste o email/), porConfirmar: true })
  })

  it('outros erros não oferecem reenviar', async () => {
    const { result, mocks } = montar()
    mocks.signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials', message: 'x' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.entrar('ana@exemplo.pt', 'segredo123')
    })
    expect(resposta).not.toHaveProperty('porConfirmar')
  })

  it('reenvia o email de confirmação com o endereço do site', async () => {
    const { result, mocks } = montar()
    let resposta: { ok: boolean; mensagem?: string } | undefined
    await act(async () => {
      resposta = await result.current.reenviarConfirmacao('  ana@exemplo.pt ')
    })
    expect(mocks.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'ana@exemplo.pt',
      options: { emailRedirectTo: expect.any(String) },
    })
    expect(resposta?.ok).toBe(true)
    expect(resposta?.mensagem).toMatch(/ana@exemplo\.pt.*Spam/)
  })

  it('traduz o limite de envios ao reenviar', async () => {
    const { result, mocks } = montar()
    mocks.resend.mockResolvedValue({ data: {}, error: { code: 'over_email_send_rate_limit', message: 'x' } })
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.reenviarConfirmacao('ana@exemplo.pt')
    })
    expect(resposta).toMatchObject({ ok: false, erro: expect.stringMatching(/emails a mais/) })
  })

  it('reenviar sem rede não rebenta', async () => {
    const { result, mocks } = montar()
    mocks.resend.mockRejectedValue(new TypeError('Failed to fetch'))
    let resposta: unknown
    await act(async () => {
      resposta = await result.current.reenviarConfirmacao('ana@exemplo.pt')
    })
    expect(resposta).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
  })
})
