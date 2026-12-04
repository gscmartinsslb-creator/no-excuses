/** A mensagem quando não há rede. Outras partes da app comparam com ela para saber que falhou a ligação. */
export const ERRO_SEM_LIGACAO = 'Sem ligação à internet. Tenta outra vez.'

const POR_CODIGO: Readonly<Record<string, string>> = {
  invalid_credentials: 'Email ou palavra-passe incorretos.',
  email_not_confirmed: 'Ainda não confirmaste o email. Abre a mensagem que te enviámos.',
  weak_password: 'A palavra-passe é demasiado fraca. Usa pelo menos 8 caracteres.',
  over_email_send_rate_limit: 'Já foram enviados emails a mais. Espera um pouco e tenta outra vez.',
  over_request_rate_limit: 'Demasiados pedidos seguidos. Espera um minuto e tenta outra vez.',
  user_already_exists: 'Já existe uma conta com este email. Tenta entrar.',
  email_address_invalid: 'Este email não é válido.',
  same_password: 'A nova palavra-passe tem de ser diferente da anterior.',
  signup_disabled: 'Os registos estão fechados de momento.',
}

/** Transforma erros técnicos em mensagens claras, em português, sem expor detalhes internos. */
export function traduzirErro(erro: unknown): string {
  const e = (erro ?? {}) as { code?: unknown; message?: unknown; name?: unknown }

  if (typeof e.code === 'string') {
    const mensagem = POR_CODIGO[e.code]
    if (mensagem) return mensagem
  }

  const texto = typeof e.message === 'string' ? e.message : ''
  // Quando o convite é inválido o gatilho da base de dados recusa a conta. O servidor devolve
  // {"code":"P0001","message":"Convite inválido ou expirado"} (confirmado no servidor real).
  // A segunda forma é a mensagem genérica que o Supabase usa se esconder o detalhe.
  if (/convite/i.test(texto) || /database error saving new user/i.test(texto)) {
    return 'Convite inválido ou já usado. Confirma o código e tenta outra vez.'
  }
  // Limites do exercício próprio e das frases favoritas (código 54000 da base de dados): a mensagem do servidor já é clara.
  if (e.code === '54000' && /exerc[ií]cios|frases favoritas|alimentos por dia|telemóveis com lembretes|mensagens nas últimas/i.test(texto)) return texto
  // Avisos de plano (exercício repetido no dia, último exercício do dia): as mensagens do servidor já são claras.
  if ((e.code === '23505' || e.code === '23514') && /^(Este exercício já está|Cada dia precisa|Só podes pausar)/.test(texto)) return texto
  if (e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|network request failed/i.test(texto)) {
    return ERRO_SEM_LIGACAO
  }
  return 'Algo correu mal. Tenta outra vez dentro de instantes.'
}
