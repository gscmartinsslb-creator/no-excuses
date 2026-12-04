import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { enderecoDoSite, supabase } from '../lib/supabase'
import { AuthContext, type Auth, type DadosRegisto, type EstadoAuth, type ResultadoAuth } from './contexto'
import { traduzirErro } from './erros'
import { eErroDeLigacao, lerSessaoGuardada } from './sessaoGuardada'

export type AuthApi = SupabaseClient['auth']

function nomeDaSessao(sessao: Session): string | null {
  const nome: unknown = sessao.user.user_metadata?.display_name
  return typeof nome === 'string' && nome.trim() !== '' ? nome : null
}

/** `api` existe para os testes poderem substituir o Supabase por uma versão falsa. */
export function AuthProvider({ api = supabase.auth, children }: { api?: AuthApi; children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregou, setCarregou] = useState(false)
  const [aRecuperar, setARecuperar] = useState(false)

  useEffect(() => {
    let ativo = true

    void api.getSession().then(({ data, error }) => {
      if (!ativo) return
      // Sem internet e com o acesso expirado o Supabase não consegue renová-lo e devolve \"sem sessão\":
      // usamos a sessão guardada, para a app abrir com os últimos dados. Com internet, volta tudo ao normal.
      setSessao(data.session ?? (eErroDeLigacao(error) ? lerSessaoGuardada() : null))
      setCarregou(true)
    })

    // Nota: aqui só se guarda estado. Chamar o Supabase dentro deste callback pode bloquear.
    const { data } = api.onAuthStateChange((evento, novaSessao) => {
      if (evento === 'PASSWORD_RECOVERY') setARecuperar(true)
      if (evento === 'SIGNED_OUT') setARecuperar(false)
      setSessao(novaSessao)
      setCarregou(true)
    })

    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [api])

  const entrar = useCallback(
    async (email: string, senha: string): Promise<ResultadoAuth> => {
      try {
        const { error } = await api.signInWithPassword({ email: email.trim(), password: senha })
        if (!error) return { ok: true }
        return error.code === 'email_not_confirmed'
          ? { ok: false, erro: traduzirErro(error), porConfirmar: true }
          : { ok: false, erro: traduzirErro(error) }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
    [api],
  )

  const registar = useCallback(
    async ({ email, senha, nome, convite }: DadosRegisto): Promise<ResultadoAuth> => {
      try {
        const { error } = await api.signUp({
          email: email.trim(),
          password: senha,
          options: {
            data: { display_name: nome.trim(), invite_code: convite.trim() },
            emailRedirectTo: enderecoDoSite(),
          },
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return {
          ok: true,
          mensagem: `Enviámos um email de confirmação para ${email.trim()}. Abre-o para ativares a conta.`,
        }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
    [api],
  )

  const pedirRecuperacao = useCallback(
    async (email: string): Promise<ResultadoAuth> => {
      try {
        const { error } = await api.resetPasswordForEmail(email.trim(), { redirectTo: enderecoDoSite() })
        if (error) return { ok: false, erro: traduzirErro(error) }
        // Mesma resposta exista ou não o email, para não revelar quem tem conta.
        return {
          ok: true,
          mensagem: 'Se existir uma conta com este email, enviámos-lhe um link para criar uma nova palavra-passe.',
        }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
    [api],
  )

  const reenviarConfirmacao = useCallback(
    async (email: string): Promise<ResultadoAuth> => {
      try {
        const limpo = email.trim()
        const { error } = await api.resend({ type: 'signup', email: limpo, options: { emailRedirectTo: enderecoDoSite() } })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return {
          ok: true,
          mensagem: `Enviámos outra vez o email para ${limpo}. Pode demorar uns minutos; procura também em Spam e em Promoções.`,
        }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
    [api],
  )

  const definirNovaSenha = useCallback(
    async (senha: string): Promise<ResultadoAuth> => {
      try {
        const { error } = await api.updateUser({ password: senha })
        if (error) return { ok: false, erro: traduzirErro(error) }
        setARecuperar(false)
        return { ok: true }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
    [api],
  )

  const sair = useCallback(async () => {
    // Só neste aparelho: por omissão o Supabase termina a sessão em TODOS (o telemóvel saía quando se saía no PC).
    await api.signOut({ scope: 'local' })
  }, [api])

  const estado = useMemo<EstadoAuth>(() => {
    if (!carregou) return { tipo: 'a-carregar' }
    if (aRecuperar && sessao) return { tipo: 'recuperar-senha' }
    if (sessao) return { tipo: 'autenticado', nome: nomeDaSessao(sessao), email: sessao.user.email ?? '' }
    return { tipo: 'sem-sessao' }
  }, [carregou, aRecuperar, sessao])

  const valor = useMemo<Auth>(
    () => ({ estado, entrar, registar, pedirRecuperacao, reenviarConfirmacao, definirNovaSenha, sair }),
    [estado, entrar, registar, pedirRecuperacao, reenviarConfirmacao, definirNovaSenha, sair],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
