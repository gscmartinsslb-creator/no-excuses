import { describe, expect, it } from 'vitest'
import { avisoDeTeste, diasDeTeste, formatarDuracao, lerCintura, lerPeso, mediaDeSono, minutosDeSono } from './logica'
import type { Acesso, RegistoSono } from './tipos'

describe('minutosDeSono', () => {
  it('passa a meia-noite', () => expect(minutosDeSono('23:00', '07:00')).toBe(480))
  it('no mesmo dia (sesta)', () => expect(minutosDeSono('14:00', '15:30')).toBe(90))
  it('depois da meia-noite', () => expect(minutosDeSono('00:30', '07:30')).toBe(420))
  it('zero minutos é inválido', () => expect(minutosDeSono('07:00', '07:00')).toBeNull())
  it('menos de 30 minutos é inválido', () => expect(minutosDeSono('07:00', '07:20')).toBeNull())
  it('mais de 18 horas é inválido', () => expect(minutosDeSono('07:00', '02:00')).toBeNull())
  it('horas mal escritas são inválidas', () => {
    expect(minutosDeSono('25:00', '07:00')).toBeNull()
    expect(minutosDeSono('23:00', '')).toBeNull()
    expect(minutosDeSono('23:60', '07:00')).toBeNull()
  })
})

describe('formatarDuracao', () => {
  it('horas e minutos', () => expect(formatarDuracao(450)).toBe('7 h 30 min'))
  it('só horas', () => expect(formatarDuracao(480)).toBe('8 h'))
  it('só minutos', () => expect(formatarDuracao(45)).toBe('45 min'))
})

describe('mediaDeSono', () => {
  const r = (data: string, minutos: number): RegistoSono => ({ data, deitou: '23:00', acordou: '07:00', minutos, qualidade: 3 })
  it('média dos últimos 7 dias, ignorando os mais antigos', () => {
    const registos = [r('2026-12-02', 480), r('2026-12-01', 420), r('2026-11-26', 360), r('2026-11-25', 100)]
    expect(mediaDeSono(registos, '2026-12-02')).toBe(420) // 02, 01 e 26 (6 dias atrás); o 25 já é o 7.º dia anterior
  })
  it('sem registos no período dá null', () => expect(mediaDeSono([r('2026-11-01', 480)], '2026-12-02')).toBeNull())
  it('não conta o futuro', () => expect(mediaDeSono([r('2026-12-03', 480)], '2026-12-02')).toBeNull())
})

describe('teste grátis', () => {
  const acesso = (resto: Partial<Acesso> = {}): Acesso => ({
    testeAte: '2026-12-08T10:00:00Z',
    paywallAtivo: false,
    temAcesso: true,
    consentimento: true,
    ...resto,
  })

  it('conta os dias que faltam (arredonda para cima)', () => {
    expect(diasDeTeste('2026-12-08T10:00:00Z', new Date('2026-12-01T10:00:00Z'))).toBe(7)
    expect(diasDeTeste('2026-12-08T10:00:00Z', new Date('2026-12-07T11:00:00Z'))).toBe(1)
    expect(diasDeTeste('2026-12-08T10:00:00Z', new Date('2026-12-08T10:00:00Z'))).toBe(0)
    expect(diasDeTeste('2026-12-08T10:00:00Z', new Date('2026-12-20T10:00:00Z'))).toBe(0)
  })

  it('aviso durante o teste', () => {
    expect(avisoDeTeste(acesso(), new Date('2026-12-01T10:00:00Z'))).toEqual({ estado: 'em-teste', texto: 'Teste grátis: faltam 7 dias.' })
    expect(avisoDeTeste(acesso(), new Date('2026-12-07T11:00:00Z')).texto).toBe('Teste grátis: falta 1 dia.')
  })

  it('terminado mas sem pagamento: continua aberto', () => {
    const aviso = avisoDeTeste(acesso(), new Date('2026-12-20T10:00:00Z'))
    expect(aviso.estado).toBe('terminado')
    expect(aviso.texto).toContain('acesso livre')
  })

  it('terminado com o interruptor ligado: bloqueado', () => {
    const aviso = avisoDeTeste(acesso({ paywallAtivo: true, temAcesso: false }), new Date('2026-12-20T10:00:00Z'))
    expect(aviso.estado).toBe('bloqueado')
  })
})

describe('ler números', () => {
  it('peso com vírgula ou ponto', () => {
    expect(lerPeso('78,4')).toBe(78.4)
    expect(lerPeso(' 78.4 ')).toBe(78.4)
    expect(lerPeso('80')).toBe(80)
  })
  it('peso inválido', () => {
    expect(lerPeso('')).toBeNull()
    expect(lerPeso('abc')).toBeNull()
    expect(lerPeso('5')).toBeNull()
    expect(lerPeso('78,45')).toBeNull()
    expect(lerPeso('500')).toBeNull()
  })
  it('cintura é opcional', () => {
    expect(lerCintura('')).toBeNull()
    expect(lerCintura('85,5')).toBe(85.5)
    expect(lerCintura('5')).toBe('invalido')
    expect(lerCintura('abc')).toBe('invalido')
  })
})
