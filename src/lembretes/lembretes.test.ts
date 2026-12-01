import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDadosSupabase } from '../dados/dadosSupabase'
import { chavePushDeResposta, lembretesDeLinha, resultadoDoTesteDeResposta } from '../dados/mapeamento'
import { afterEach } from 'vitest'
import { explicarErroDePush } from './erros'
import { chaveEmBytes, pushDoBrowser } from './push'
import { horaParaMinutos, minutosParaHora } from './tipos'

const CHAVE = 'B'.repeat(87)

describe('horas', () => {
  it('converte minutos em hora e ao contrário', () => {
    expect(minutosParaHora(1050)).toBe('17:30')
    expect(minutosParaHora(0)).toBe('00:00')
    expect(minutosParaHora(1439 - 14)).toBe('23:45')
    expect(horaParaMinutos('17:30')).toBe(1050)
    expect(horaParaMinutos('00:00')).toBe(0)
    expect(horaParaMinutos('23:45')).toBe(1425)
  })

  it.each([['17:10'], ['24:00'], ['7:30'], ['17h30'], [''], ['17:30:00'], ['ab:cd'], ['17:60']])('recusa "%s"', (texto) => {
    expect(horaParaMinutos(texto)).toBeNull()
  })

  it('ida e volta para todas as horas válidas', () => {
    for (let m = 0; m < 1440; m += 15) expect(horaParaMinutos(minutosParaHora(m))).toBe(m)
  })
})

describe('chaveEmBytes', () => {
  it('converte base64url em bytes (a chave do servidor tem 65 bytes)', () => {
    const bytes = chaveEmBytes('BKt_0YAIC00xNRU044ZbNhM10e6nwmTFxTfq6lbEictawRgANxcjK5A_W-FXUHCPTcwrC0xprNmSwVllg7fB-48')
    expect(bytes).toHaveLength(65)
    expect(bytes[0]).toBe(0x04) // chave de curva elítica sem compressão
  })

  it('aceita os caracteres - e _ do base64url', () => {
    expect(Array.from(chaveEmBytes('-_-_'))).toEqual([0xfb, 0xff, 0xbf])
  })
})

describe('conversões dos lembretes', () => {
  it('sem linha = ainda não escolheu', () => {
    expect(lembretesDeLinha(null)).toBeNull()
  })

  it('converte uma linha válida', () => {
    expect(lembretesDeLinha({ training: true, at_risk: false, minute_of_day: 1050 })).toEqual({ treino: true, emRisco: false, minutos: 1050 })
  })

  it.each([
    ['booleano em texto', { training: 'sim', at_risk: true, minute_of_day: 1050 }],
    ['hora que não é de 15 em 15', { training: true, at_risk: true, minute_of_day: 1051 }],
    ['hora acima de 24h', { training: true, at_risk: true, minute_of_day: 1500 }],
    ['hora em texto', { training: true, at_risk: true, minute_of_day: '1050' }],
    ['linha que não é objeto', 'x'],
  ])('recusa %s', (_n, linha) => {
    expect(() => lembretesDeLinha(linha)).toThrow()
  })

  it('só aceita uma chave pública com a forma certa', () => {
    expect(chavePushDeResposta({ chave: CHAVE })).toBe(CHAVE)
    for (const mau of [{}, { chave: 'curta' }, { chave: 'a b'.repeat(30) }, { chave: 5 }, null, 'x']) {
      expect(() => chavePushDeResposta(mau)).toThrow()
    }
  })

  it('o resultado do teste tem de ter os três números', () => {
    expect(resultadoDoTesteDeResposta({ enviadas: 1, removidas: 0, falhadas: 2 })).toEqual({ enviadas: 1, removidas: 0, falhadas: 2 })
    expect(() => resultadoDoTesteDeResposta({ enviadas: 1 })).toThrow()
    expect(() => resultadoDoTesteDeResposta(null)).toThrow()
  })
})

describe('dados dos lembretes no Supabase', () => {
  function cliente(o: { leitura?: { data?: unknown; error?: unknown }; rpc?: { data?: unknown; error?: unknown } | Error; funcao?: { data?: unknown; error?: unknown } }) {
    const construtor: Record<string, unknown> = {}
    for (const m of ['select']) construtor[m] = vi.fn(() => construtor)
    construtor.maybeSingle = vi.fn(async () => ({ data: null, error: null, ...o.leitura }))
    const from = vi.fn(() => construtor)
    const rpc = vi.fn(async () => {
      if (o.rpc instanceof Error) throw o.rpc
      return { data: null, error: null, ...o.rpc }
    })
    const invoke = vi.fn(async () => ({ data: null, error: null, ...o.funcao }))
    return { c: { from, rpc, functions: { invoke } } as unknown as SupabaseClient, from, rpc, invoke, construtor }
  }

  it('carregarLembretes lê só as definições da pessoa', async () => {
    const { c, from, construtor } = cliente({ leitura: { data: { training: true, at_risk: true, minute_of_day: 1050 } } })
    expect(await criarDadosSupabase(c).carregarLembretes()).toEqual({ ok: true, valor: { treino: true, emRisco: true, minutos: 1050 } })
    expect(from).toHaveBeenCalledWith('reminder_settings')
    expect(construtor.select).toHaveBeenCalledWith('training, at_risk, minute_of_day')
  })

  it('guardar definições e subscrições chama as funções seguras', async () => {
    const a = cliente({})
    await criarDadosSupabase(a.c).guardarLembretes({ treino: true, emRisco: false, minutos: 1065 })
    expect(a.rpc).toHaveBeenCalledWith('save_reminder_settings', { p_training: true, p_at_risk: false, p_minute: 1065 })

    const b = cliente({})
    await criarDadosSupabase(b.c).guardarSubscricao({ endpoint: 'https://x.test/e', p256dh: 'p', auth: 'a' })
    expect(b.rpc).toHaveBeenCalledWith('save_push_subscription', { p_endpoint: 'https://x.test/e', p_p256dh: 'p', p_auth: 'a' })

    const c2 = cliente({})
    await criarDadosSupabase(c2.c).removerSubscricao('https://x.test/e')
    expect(c2.rpc).toHaveBeenCalledWith('remove_push_subscription', { p_endpoint: 'https://x.test/e' })
  })

  it('a chave vem da função de servidor e é validada', async () => {
    const { c, invoke } = cliente({ funcao: { data: { chave: CHAVE } } })
    expect(await criarDadosSupabase(c).obterChavePush()).toEqual({ ok: true, valor: CHAVE })
    expect(invoke).toHaveBeenCalledWith('lembretes', { body: { acao: 'chave' } })
    const estranha = cliente({ funcao: { data: { chave: 'x' } } })
    expect((await criarDadosSupabase(estranha.c).obterChavePush()).ok).toBe(false)
  })

  it('o teste chama a função de servidor com a ação "teste"', async () => {
    const { c, invoke } = cliente({ funcao: { data: { enviadas: 1, removidas: 0, falhadas: 0 } } })
    expect(await criarDadosSupabase(c).enviarNotificacaoDeTeste()).toEqual({ ok: true, valor: { enviadas: 1, removidas: 0, falhadas: 0 } })
    expect(invoke).toHaveBeenCalledWith('lembretes', { body: { acao: 'teste' } })
  })

  it('sem rede, as funções de servidor dão a mensagem de ligação; outros erros, a genérica', async () => {
    const semRede = cliente({ funcao: { error: { name: 'FunctionsFetchError', message: 'x' } } })
    expect(await criarDadosSupabase(semRede.c).obterChavePush()).toEqual({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
    const outro = cliente({ funcao: { error: { name: 'FunctionsHttpError', message: 'x' } } })
    const r = await criarDadosSupabase(outro.c).enviarNotificacaoDeTeste()
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toContain('Algo correu mal')
  })

  it('o limite de 5 telemóveis chega em português, como o servidor o diz', async () => {
    const { c } = cliente({ rpc: { error: { code: '54000', message: 'Atingiste o limite de 5 telemóveis com lembretes' } } })
    const r = await criarDadosSupabase(c).guardarSubscricao({ endpoint: 'https://x.test/e', p256dh: 'p', auth: 'a' })
    expect(r).toEqual({ ok: false, erro: 'Atingiste o limite de 5 telemóveis com lembretes' })
  })
})

describe('pushDoBrowser', () => {
  const semFim = () => new Promise<never>(() => {}) // o "ready" quando não há service worker: nunca responde

  function instalar(o: { registo: unknown; ready?: Promise<unknown> }) {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { getRegistration: async () => o.registo, ready: o.ready ?? Promise.resolve(o.registo) },
    })
    Object.defineProperty(window, 'PushManager', { configurable: true, value: class {} })
    Object.defineProperty(window, 'Notification', { configurable: true, value: { permission: 'granted', requestPermission: async () => 'granted' } })
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
    Reflect.deleteProperty(window, 'PushManager')
    Reflect.deleteProperty(window, 'Notification')
  })

  const subFalsa = (o: { endpoint?: string; keys?: Record<string, string> } = {}) => ({
    endpoint: o.endpoint ?? 'https://push.exemplo.test/x',
    toJSON: () => ({ endpoint: o.endpoint ?? 'https://push.exemplo.test/x', keys: o.keys ?? { p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) } }),
    unsubscribe: vi.fn(async () => true),
  })

  it('sem suporte do browser, diz que não está suportado', () => {
    expect(pushDoBrowser.suportado()).toBe(false)
  })

  it('com suporte, diz que está', () => {
    instalar({ registo: {} })
    expect(pushDoBrowser.suportado()).toBe(true)
    expect(pushDoBrowser.permissao()).toBe('granted')
  })

  it('SEM service worker nada fica pendurado (o "ready" nunca responderia): devolve vazio depressa', async () => {
    instalar({ registo: undefined, ready: semFim() })
    expect(await pushDoBrowser.subscricaoAtual()).toBeNull()
    expect(await pushDoBrowser.cancelar()).toBeNull()
    await expect(pushDoBrowser.subscrever(CHAVE)).rejects.toThrow('Service worker indisponível')
  })

  it('lê a subscrição existente', async () => {
    const sub = subFalsa()
    instalar({ registo: { pushManager: { getSubscription: async () => sub } } })
    expect(await pushDoBrowser.subscricaoAtual()).toEqual({ endpoint: 'https://push.exemplo.test/x', p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) })
  })

  it('subscrever envia a chave em bytes e pede só notificações visíveis', async () => {
    const subscribe = vi.fn(async () => subFalsa())
    instalar({ registo: { pushManager: { subscribe } } })
    await pushDoBrowser.subscrever('BKt_0YAIC00xNRU044ZbNhM10e6nwmTFxTfq6lbEictawRgANxcjK5A_W-FXUHCPTcwrC0xprNmSwVllg7fB-48')
    const [opcoes] = subscribe.mock.calls[0] as unknown as [{ userVisibleOnly: boolean; applicationServerKey: Uint8Array }]
    expect(opcoes.userVisibleOnly).toBe(true)
    expect(opcoes.applicationServerKey).toHaveLength(65)
  })

  it('uma subscrição incompleta é recusada', async () => {
    instalar({ registo: { pushManager: { subscribe: async () => subFalsa({ keys: { p256dh: 'só uma' } }) } } })
    await expect(pushDoBrowser.subscrever(CHAVE)).rejects.toThrow('incompleta')
  })

  it('cancelar desfaz a subscrição e devolve o endereço', async () => {
    const sub = subFalsa()
    instalar({ registo: { pushManager: { getSubscription: async () => sub } } })
    expect(await pushDoBrowser.cancelar()).toBe('https://push.exemplo.test/x')
    expect(sub.unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('cancelar sem subscrição devolve null', async () => {
    instalar({ registo: { pushManager: { getSubscription: async () => null } } })
    expect(await pushDoBrowser.cancelar()).toBeNull()
  })
})
describe('explicarErroDePush', () => {
  it.each([
    ['NotAllowedError', /não deixou ativar as notificações/],
    ['AbortError', /serviço de notificações do Google não respondeu/],
    ['InvalidStateError', /recuperar de uma ativação anterior/],
    ['NotSupportedError', /não deixa ativar as notificações/],
    ['SecurityError', /não deixa ativar as notificações/],
  ])('%s tem uma explicação própria e mostra o nome técnico', (nome, parte) => {
    const texto = explicarErroDePush(new DOMException('x', nome))
    expect(texto).toMatch(parte)
    expect(texto).toContain(`(${nome})`)
  })

  it('um erro desconhecido tem a mensagem geral, com o nome técnico', () => {
    expect(explicarErroDePush(new TypeError('x'))).toBe('Não foi possível ativar as notificações. Tenta outra vez dentro de instantes. (TypeError)')
    expect(explicarErroDePush('texto')).toContain('(string)')
  })
})