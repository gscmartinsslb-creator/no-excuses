import { describe, expect, it } from 'vitest'
import { traduzirErro } from './erros'

describe('traduzirErro', () => {
  it('traduz os códigos conhecidos', () => {
    expect(traduzirErro({ code: 'invalid_credentials' })).toBe('Email ou palavra-passe incorretos.')
    expect(traduzirErro({ code: 'email_not_confirmed' })).toMatch(/confirmaste o email/)
    expect(traduzirErro({ code: 'weak_password' })).toMatch(/fraca/)
    expect(traduzirErro({ code: 'over_email_send_rate_limit' })).toMatch(/emails a mais/)
    expect(traduzirErro({ code: 'same_password' })).toMatch(/diferente/)
  })

  it('percebe que um convite inválido recusou a conta (resposta real do servidor)', () => {
    expect(traduzirErro({ code: 'P0001', message: 'Convite inválido ou expirado' })).toMatch(/Convite inválido ou já usado/)
  })

  it('percebe também a mensagem genérica do Supabase', () => {
    expect(traduzirErro({ message: 'Database error saving new user' })).toMatch(/Convite inválido/)
  })

  it('um erro P0001 que não fala de convites não é tratado como convite', () => {
    expect(traduzirErro({ code: 'P0001', message: 'outra coisa qualquer' })).toMatch(/Algo correu mal/)
  })

  it('percebe falhas de ligação', () => {
    expect(traduzirErro({ name: 'AuthRetryableFetchError', message: 'x' })).toMatch(/ligação/)
    expect(traduzirErro(new TypeError('Failed to fetch'))).toMatch(/ligação/)
  })

  it('nunca mostra detalhes técnicos de erros desconhecidos', () => {
    const mensagem = traduzirErro({ code: 'qualquer_coisa', message: 'SELECT * FROM auth.users falhou' })
    expect(mensagem).toBe('Algo correu mal. Tenta outra vez dentro de instantes.')
    expect(mensagem).not.toMatch(/SELECT|auth\.users/)
  })

  it('aguenta valores estranhos sem rebentar', () => {
    expect(traduzirErro(null)).toMatch(/Algo correu mal/)
    expect(traduzirErro(undefined)).toMatch(/Algo correu mal/)
    expect(traduzirErro('texto')).toMatch(/Algo correu mal/)
    expect(traduzirErro(42)).toMatch(/Algo correu mal/)
  })
})
