import type { Session } from '@supabase/supabase-js'
import { CHAVE_DA_SESSAO } from '../lib/supabase'

/**
 * A sessão que o Supabase deixou guardada no telemóvel. Serve para a app abrir sem internet quando o acesso
 * já expirou (renovar exige internet): mostra os dados guardados e, quando a ligação voltar, o Supabase renova
 * a sessão sozinho. Devolve null se não houver nada guardado ou se estiver mal formado.
 */
export function lerSessaoGuardada(armazem: Pick<Storage, 'getItem'> = window.localStorage): Session | null {
  try {
    const texto = armazem.getItem(CHAVE_DA_SESSAO)
    if (!texto) return null
    const s: unknown = JSON.parse(texto)
    if (typeof s !== 'object' || s === null) return null
    const { access_token, refresh_token, user } = s as Partial<Session>
    if (typeof access_token !== 'string' || typeof refresh_token !== 'string') return null
    if (typeof user?.id !== 'string' || typeof user.email !== 'string') return null
    return s as Session
  } catch {
    return null
  }
}

/** O erro de ligação do Supabase (sem internet ou servidor inalcançável). */
export function eErroDeLigacao(erro: unknown): boolean {
  return typeof erro === 'object' && erro !== null && (erro as { name?: unknown }).name === 'AuthRetryableFetchError'
}