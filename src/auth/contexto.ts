import { createContext, useContext } from 'react'

export type EstadoAuth =
  | { tipo: 'a-carregar' }
  | { tipo: 'sem-sessao' }
  | { tipo: 'recuperar-senha' }
  | { tipo: 'autenticado'; nome: string | null; email: string }

/** `porConfirmar`: a conta existe mas o email ainda não foi confirmado (o ecrã oferece reenviar o email). */
export type ResultadoAuth = { ok: true; mensagem?: string } | { ok: false; erro: string; porConfirmar?: true }

export type DadosRegisto = { email: string; senha: string; nome: string; convite: string }

export type Auth = {
  estado: EstadoAuth
  entrar: (email: string, senha: string) => Promise<ResultadoAuth>
  registar: (dados: DadosRegisto) => Promise<ResultadoAuth>
  pedirRecuperacao: (email: string) => Promise<ResultadoAuth>
  reenviarConfirmacao: (email: string) => Promise<ResultadoAuth>
  definirNovaSenha: (senha: string) => Promise<ResultadoAuth>
  sair: () => Promise<void>
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const valor = useContext(AuthContext)
  if (!valor) {
    throw new Error('useAuth tem de ser usado dentro de <AuthProvider>')
  }
  return valor
}
