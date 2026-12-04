import { describe, expect, it, vi } from 'vitest'
import type { Dados } from '../dados/contexto'
import type { PushApi } from './push'
import { sincronizarSubscricao } from './sincronizar'
import type { SubscricaoPush } from './tipos'

const SUB: SubscricaoPush = { endpoint: 'https://push.exemplo.test/abc', p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) }

function push(o: Partial<PushApi> = {}): PushApi {
  return {
    suportado: () => true,
    permissao: () => 'granted',
    pedirPermissao: vi.fn(async () => 'granted' as const),
    subscricaoAtual: vi.fn(async () => SUB),
    subscrever: vi.fn(async () => SUB),
    cancelar: vi.fn(async () => null),
    ...o,
  }
}

const guardarOk = () => vi.fn<Dados['guardarSubscricao']>(async () => ({ ok: true, valor: null }))

describe('sincronizar os lembretes ao abrir a app', () => {
  it('volta a guardar no servidor a inscrição que o telemóvel já tem', async () => {
    const guardar = guardarOk()
    const p = push()
    expect(await sincronizarSubscricao(p, guardar)).toBe('sincronizado')
    expect(guardar).toHaveBeenCalledWith(SUB)
    // nunca pede permissão nem cria inscrições novas
    expect(p.pedirPermissao).not.toHaveBeenCalled()
    expect(p.subscrever).not.toHaveBeenCalled()
  })

  it('não faz nada se o telemóvel não estiver inscrito', async () => {
    const guardar = guardarOk()
    expect(await sincronizarSubscricao(push({ subscricaoAtual: async () => null }), guardar)).toBe('sem-lembretes')
    expect(guardar).not.toHaveBeenCalled()
  })

  it('não faz nada sem permissão de notificações', async () => {
    const guardar = guardarOk()
    expect(await sincronizarSubscricao(push({ permissao: () => 'default' }), guardar)).toBe('sem-lembretes')
    expect(guardar).not.toHaveBeenCalled()
  })

  it('não faz nada num browser sem notificações', async () => {
    const guardar = guardarOk()
    const p = push({ suportado: () => false, permissao: () => { throw new Error('Notification não existe') } })
    expect(await sincronizarSubscricao(p, guardar)).toBe('sem-lembretes')
    expect(guardar).not.toHaveBeenCalled()
  })

  it('falhas do servidor ou do browser não rebentam a app', async () => {
    const recusa = vi.fn<Dados['guardarSubscricao']>(async () => ({ ok: false, erro: 'x' }))
    expect(await sincronizarSubscricao(push(), recusa)).toBe('falhou')
    const rebenta = push({ subscricaoAtual: async () => { throw new Error('sw') } })
    expect(await sincronizarSubscricao(rebenta, guardarOk())).toBe('falhou')
  })
})
