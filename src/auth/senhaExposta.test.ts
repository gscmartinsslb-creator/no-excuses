import { describe, expect, it, vi } from 'vitest'
import { senhaFoiExposta } from './senhaExposta'

// SHA-1 de "password" = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const resposta = (texto: string, ok = true) => vi.fn<typeof fetch>(async () => ({ ok, text: async () => texto }) as Response)

describe('senhaFoiExposta', () => {
  it('só envia os 5 primeiros caracteres do resumo, nunca a palavra-passe', async () => {
    const pedir = resposta('0018A45C4D1DEF81644B54AB7F969B88D65:1')
    await senhaFoiExposta('password', pedir)
    const url = String(pedir.mock.calls[0]?.[0])
    expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6')
    expect(url).toMatch(/\/range\/[0-9A-F]{5}$/) // só 5 caracteres do resumo, mais nada
  })

  it('devolve true quando o resto do resumo aparece na lista com contagem', async () => {
    const pedir = resposta('1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\nOUTRO0000000000000000000000000000000:2')
    expect(await senhaFoiExposta('password', pedir)).toBe(true)
  })

  it('devolve false quando não aparece', async () => {
    expect(await senhaFoiExposta('password', resposta('AAAA0000000000000000000000000000000:5'))).toBe(false)
  })

  it('ignora as linhas de preenchimento (contagem 0)', async () => {
    expect(await senhaFoiExposta('password', resposta('1E4C9B93F3F0682250B6CF8331B7EE68FD8:0'))).toBe(false)
  })

  it('não bloqueia ninguém se o serviço falhar ou responder com erro', async () => {
    expect(await senhaFoiExposta('password', vi.fn<typeof fetch>(async () => Promise.reject(new TypeError('Failed to fetch'))))).toBe(false)
    expect(await senhaFoiExposta('password', resposta('', false))).toBe(false)
  })
})
