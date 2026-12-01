import { createClient } from '@supabase/supabase-js'

/**
 * Estas duas chaves são PÚBLICAS por desenho: qualquer site que use o Supabase as mostra.
 * Quem protege os dados são as regras de segurança por linha (RLS) na base de dados,
 * testadas em supabase/tests/isolamento.sql. Chaves secretas NUNCA entram neste ficheiro.
 */
export const SUPABASE_URL = 'https://vlepdmkmwaejmnpfhvnh.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_dZV4Dk6uQ8X3x3b05oHrag_5krOSVcA'

/** Onde o Supabase guarda a sessão no telemóvel (localStorage). */
export const CHAVE_DA_SESSAO = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    // PKCE devolve um "?code=" no endereço, que convive bem com o HashRouter (#/...).
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/** Endereço do site sem o "#", usado nos links dos emails de confirmação e recuperação. */
export function enderecoDoSite(): string {
  return `${window.location.origin}${window.location.pathname}`
}
