/** Cada função devolve a mensagem de erro, ou null se o valor é válido. */

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validarEmail(email: string): string | null {
  const valor = email.trim()
  if (valor === '') return 'Escreve o teu email.'
  if (!FORMATO_EMAIL.test(valor)) return 'Este email não parece válido.'
  return null
}

/** O limite de 72 existe porque o sistema de palavras-passe só lê os primeiros 72 bytes. */
export function validarSenha(senha: string): string | null {
  if (senha === '') return 'Escreve a tua palavra-passe.'
  if (senha.length < 8) return 'A palavra-passe precisa de pelo menos 8 caracteres.'
  if (new TextEncoder().encode(senha).length > 72) return 'A palavra-passe é demasiado longa (máximo 72 caracteres).'
  return null
}

/** Para entrar basta que não esteja vazia (a regra dos 8 só vale ao criar). */
export function validarSenhaDeEntrada(senha: string): string | null {
  return senha === '' ? 'Escreve a tua palavra-passe.' : null
}

export function validarNome(nome: string): string | null {
  const valor = nome.trim()
  if (valor === '') return 'Escreve o teu nome.'
  if (valor.length > 60) return 'O nome pode ter no máximo 60 caracteres.'
  return null
}

export function validarConvite(convite: string): string | null {
  const valor = convite.trim()
  if (valor === '') return 'Escreve o código de convite.'
  if (valor.length < 6) return 'O código de convite tem pelo menos 6 caracteres.'
  return null
}

export function validarConfirmacao(senha: string, confirmacao: string): string | null {
  if (confirmacao === '') return 'Repete a palavra-passe.'
  if (senha !== confirmacao) return 'As palavras-passe não coincidem.'
  return null
}
