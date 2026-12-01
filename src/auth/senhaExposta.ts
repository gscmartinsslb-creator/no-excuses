/** A mensagem quando a palavra-passe já apareceu numa fuga de dados. */
export const ERRO_SENHA_EXPOSTA = 'Esta palavra-passe já apareceu em fugas de dados conhecidas. Escolhe outra.'

async function sha1Maiusculas(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto)
  const resumo = await crypto.subtle.digest('SHA-1', bytes)
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/**
 * Verifica no Have I Been Pwned se a palavra-passe já foi exposta numa fuga de dados.
 * Privacidade (k-anonymity): só os 5 primeiros caracteres do resumo (SHA-1) saem do telemóvel;
 * a palavra-passe nunca sai e o serviço não consegue saber qual é.
 * Se o serviço não responder (ou demorar), devolve false: não impede ninguém de criar conta.
 */
export async function senhaFoiExposta(
  senha: string,
  pedir: typeof fetch = (...args) => fetch(...args),
  limiteMs = 4000,
): Promise<boolean> {
  try {
    const resumo = await sha1Maiusculas(senha)
    const prefixo = resumo.slice(0, 5)
    const resto = resumo.slice(5)
    const resposta = await pedir(`https://api.pwnedpasswords.com/range/${prefixo}`, {
      headers: { 'Add-Padding': 'true' }, // respostas com linhas falsas: esconde quantos resultados reais há
      signal: AbortSignal.timeout(limiteMs),
    })
    if (!resposta.ok) return false
    const texto = await resposta.text()
    return texto.split('\n').some((linha) => {
      const [sufixo, vezes] = linha.trim().split(':')
      return sufixo === resto && Number(vezes) > 0
    })
  } catch {
    return false
  }
}
