import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DadosContext, type Dados } from '../dados/contexto'
import type { PushApi } from '../lembretes/push'
import type { ConfigDeitar, ConfigLembretes, SubscricaoPush } from '../lembretes/tipos'
import { dadosFalsos } from '../test/dadosFalsos'
import { Lembretes } from './Lembretes'

const SUB: SubscricaoPush = { endpoint: 'https://push.exemplo.test/abc', p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) }

function pushFalso(o: Omit<Partial<PushApi>, 'permissao'> & { permissao?: NotificationPermission; sub?: SubscricaoPush | null } = {}): PushApi {
  const { permissao: permissaoInicial, sub: subInicial, ...funcoes } = o
  let permissao: NotificationPermission = permissaoInicial ?? 'default'
  let sub: SubscricaoPush | null = subInicial ?? null
  return {
    suportado: () => true,
    permissao: () => permissao,
    pedirPermissao: vi.fn(async () => {
      permissao = permissao === 'denied' ? 'denied' : 'granted'
      return permissao
    }),
    subscricaoAtual: vi.fn(async () => sub),
    subscrever: vi.fn(async () => {
      sub = SUB
      return SUB
    }),
    cancelar: vi.fn(async () => {
      const antes = sub
      sub = null
      return antes?.endpoint ?? null
    }),
    ...funcoes,
  }
}

function abrir(o: { push?: PushApi; parcial?: Partial<Dados>; lembretes?: ConfigLembretes | null; deitar?: Partial<ConfigDeitar> } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, { lembretes: o.lembretes ?? null, deitar: o.deitar ?? {} })
  const push = o.push ?? pushFalso()
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <Lembretes push={push} />
    </DadosContext.Provider>,
  )
  return { dados, push, user }
}

const titulo = () => screen.findByRole('heading', { level: 2, name: 'Lembretes' })

describe('estados iniciais', () => {
  it('browser sem notificações: explica', async () => {
    abrir({ push: pushFalso({ suportado: () => false }) })
    await titulo()
    expect(screen.getByText(/não suporta notificações/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ativar lembretes' })).not.toBeInTheDocument()
  })

  it('permissão bloqueada: diz como as ligar', async () => {
    abrir({ push: pushFalso({ permissao: 'denied' }) })
    await titulo()
    expect(screen.getByText(/notificações estão bloqueadas/)).toBeInTheDocument()
  })

  it('ainda não ativou: convida a ativar', async () => {
    abrir()
    await titulo()
    expect(screen.getByRole('button', { name: 'Ativar lembretes' })).toBeInTheDocument()
  })

  it('já ativou: mostra as definições guardadas', async () => {
    abrir({
      push: pushFalso({ permissao: 'granted', sub: SUB }),
      lembretes: { treino: false, emRisco: true, minutos: 19 * 60 },
    })
    await titulo()
    expect(screen.getByLabelText(/Hora do lembrete/)).toHaveValue('19:00')
    expect(screen.getByLabelText(/Dia de treino/)).not.toBeChecked()
    expect(screen.getByLabelText(/Meta da semana em risco/)).toBeChecked()
  })

  it('com subscrição mas sem permissão (retirada nas definições), volta a pedir para ativar', async () => {
    abrir({ push: pushFalso({ permissao: 'default', sub: SUB }) })
    await titulo()
    expect(screen.getByRole('button', { name: 'Ativar lembretes' })).toBeInTheDocument()
  })
})

describe('ativar', () => {
  it('pede permissão, obtém a chave, subscreve, guarda o telemóvel e as definições', async () => {
    const { user, dados, push } = abrir()
    await user.click(await screen.findByRole('button', { name: 'Ativar lembretes' }))

    expect(push.pedirPermissao).toHaveBeenCalledTimes(1)
    expect(dados.obterChavePush).toHaveBeenCalledTimes(1)
    expect(push.subscrever).toHaveBeenCalledWith('B'.repeat(87))
    expect(dados.guardarSubscricao).toHaveBeenCalledWith(SUB)
    expect(dados.guardarLembretes).toHaveBeenCalledWith({ treino: true, emRisco: true, minutos: 1050 })
    expect(await screen.findByText('Lembretes ativados neste telemóvel.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Hora do lembrete/)).toHaveValue('17:30')
  })

  it('se a pessoa recusar a permissão, diz-o e não subscreve', async () => {
    const push = pushFalso({ pedirPermissao: vi.fn(async () => 'denied' as const) })
    const { user, dados } = abrir({ push })
    await user.click(await screen.findByRole('button', { name: 'Ativar lembretes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem a tua permissão')
    expect(push.subscrever).not.toHaveBeenCalled()
    expect(dados.guardarSubscricao).not.toHaveBeenCalled()
  })

  it('se não conseguir a chave do servidor, mostra o erro e não subscreve', async () => {
    const { user, push } = abrir({ parcial: { obterChavePush: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) } })
    await user.click(await screen.findByRole('button', { name: 'Ativar lembretes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(screen.getByRole('alert')).toHaveTextContent('(passo: chave)')
    expect(push.subscrever).not.toHaveBeenCalled()
  })

  it('se o servidor recusar guardar o telemóvel, cancela a subscrição (não fica meio ligado)', async () => {
    const { user, push } = abrir({
      parcial: { guardarSubscricao: async () => ({ ok: false, erro: 'Atingiste o limite de 5 telemóveis com lembretes' }) },
    })
    await user.click(await screen.findByRole('button', { name: 'Ativar lembretes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('limite de 5 telemóveis')
    expect(push.cancelar).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Ativar lembretes' })).toBeInTheDocument()
  })

  it('se o browser falhar a subscrever, explica a causa e mostra o nome técnico do erro', async () => {
    const push = pushFalso({ subscrever: vi.fn(async () => { throw new DOMException('push service error', 'AbortError') }) })
    const { user } = abrir({ push })
    await user.click(await screen.findByRole('button', { name: 'Ativar lembretes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('serviço de notificações do Google não respondeu')
    expect(screen.getByRole('alert')).toHaveTextContent('(AbortError)')
  })

  it('toques repetidos só ativam uma vez', async () => {
    const { user, dados } = abrir()
    await user.tripleClick(await screen.findByRole('button', { name: 'Ativar lembretes' }))
    await screen.findByText('Lembretes ativados neste telemóvel.')
    expect(dados.guardarSubscricao).toHaveBeenCalledTimes(1)
  })
})

describe('definições, teste e desligar', () => {
  const ativo = (lembretes: ConfigLembretes | null = { treino: true, emRisco: true, minutos: 1050 }) =>
    abrir({ push: pushFalso({ permissao: 'granted', sub: SUB }), lembretes })

  it('guarda a hora e os lembretes escolhidos', async () => {
    const { user, dados } = ativo()
    await titulo()
    const hora = screen.getByLabelText(/Hora do lembrete/)
    await user.clear(hora)
    await user.type(hora, '19:15')
    await user.click(screen.getByLabelText(/Meta da semana em risco/))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(dados.guardarLembretes).toHaveBeenCalledWith({ treino: true, emRisco: false, minutos: 19 * 60 + 15 })
    expect(await screen.findByText('Definições guardadas.')).toBeInTheDocument()
  })

  describe('hora de ir dormir', () => {
    it('vem desligada e sem campo de hora; ao ligar aparece a hora das 23:00', async () => {
      const { user } = ativo()
      await titulo()
      const opcao = screen.getByLabelText(/Hora de ir dormir/)
      expect(opcao).not.toBeChecked()
      expect(screen.queryByLabelText(/Hora de deitar/)).not.toBeInTheDocument()
      await user.click(opcao)
      expect(screen.getByLabelText(/Hora de deitar/)).toHaveValue('23:00')
    })

    it('liga, escolhe a hora e guarda (junto com os outros lembretes)', async () => {
      const { user, dados } = ativo()
      await titulo()
      await user.click(screen.getByLabelText(/Hora de ir dormir/))
      const hora = screen.getByLabelText(/Hora de deitar/)
      await user.clear(hora)
      await user.type(hora, '22:45')
      await user.click(screen.getByRole('button', { name: 'Guardar' }))
      expect(await screen.findByText('Definições guardadas.')).toBeInTheDocument()
      expect(dados.guardarDeitar).toHaveBeenCalledWith({ ativo: true, minutos: 22 * 60 + 45 })
      expect(dados.guardarLembretes).toHaveBeenCalledTimes(1)
    })

    it('abre já com o que estava guardado', async () => {
      abrir({ push: pushFalso({ permissao: 'granted', sub: SUB }), deitar: { ativo: true, minutos: 22 * 60 + 30 } })
      await titulo()
      expect(screen.getByLabelText(/Hora de ir dormir/)).toBeChecked()
      expect(screen.getByLabelText(/Hora de deitar/)).toHaveValue('22:30')
    })

    it('uma hora que não é de 15 em 15 minutos é recusada e nada é guardado', async () => {
      const { user, dados } = ativo()
      await titulo()
      await user.click(screen.getByLabelText(/Hora de ir dormir/))
      const hora = screen.getByLabelText(/Hora de deitar/)
      await user.clear(hora)
      await user.type(hora, '22:50')
      await user.click(screen.getByRole('button', { name: 'Guardar' }))
      expect(screen.getByText(/por exemplo, 23:00/)).toBeInTheDocument()
      expect(dados.guardarLembretes).not.toHaveBeenCalled()
      expect(dados.guardarDeitar).not.toHaveBeenCalled()
    })

    it('desligado, guarda-se desligado com a hora anterior', async () => {
      const { user, dados } = abrirComDeitar()
      await titulo()
      await user.click(screen.getByLabelText(/Hora de ir dormir/))
      await user.click(screen.getByRole('button', { name: 'Guardar' }))
      expect(await screen.findByText('Definições guardadas.')).toBeInTheDocument()
      expect(dados.guardarDeitar).toHaveBeenCalledWith({ ativo: false, minutos: 22 * 60 + 30 })
    })

    function abrirComDeitar() {
      return abrir({ push: pushFalso({ permissao: 'granted', sub: SUB }), deitar: { ativo: true, minutos: 22 * 60 + 30 } })
    }
  })

  it('uma hora que não é de 15 em 15 minutos é recusada, sem pedir nada ao servidor', async () => {
    const { user, dados } = ativo()
    await titulo()
    const hora = screen.getByLabelText(/Hora do lembrete/)
    await user.clear(hora)
    await user.type(hora, '17:10')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText(/de 15 em 15 minutos/)).toBeInTheDocument()
    expect(dados.guardarLembretes).not.toHaveBeenCalled()
  })

  it('se guardar falhar, mostra o erro', async () => {
    const { user } = abrir({
      push: pushFalso({ permissao: 'granted', sub: SUB }),
      parcial: { guardarLembretes: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }) },
    })
    await titulo()
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
  })

  it('"Enviar teste" diz se a notificação foi enviada', async () => {
    const { user, dados } = ativo()
    await titulo()
    await user.click(screen.getByRole('button', { name: 'Enviar teste' }))
    expect(dados.enviarNotificacaoDeTeste).toHaveBeenCalledTimes(1)
    expect(dados.enviarNotificacaoDeTeste).toHaveBeenCalled()
  })

  it('se o teste não chegar a nenhum telemóvel, avisa', async () => {
    const { user } = abrir({
      push: pushFalso({ permissao: 'granted', sub: SUB }),
      parcial: { enviarNotificacaoDeTeste: async () => ({ ok: true, valor: { enviadas: 0, removidas: 1, falhadas: 0 } }) },
    })
    await titulo()
    await user.click(screen.getByRole('button', { name: 'Enviar teste' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não conseguimos enviar o teste')
  })

  it('o teste com sucesso confirma', async () => {
    const { user } = abrir({
      push: pushFalso({ permissao: 'granted', sub: SUB }),
      parcial: { enviarNotificacaoDeTeste: async () => ({ ok: true, valor: { enviadas: 1, removidas: 0, falhadas: 0 } }) },
    })
    await titulo()
    await user.click(screen.getByRole('button', { name: 'Enviar teste' }))
    expect(await screen.findByText(/Enviámos uma notificação de teste/)).toBeInTheDocument()
  })

  it('"Desligar" cancela a subscrição, esquece o telemóvel no servidor e volta a oferecer ativar', async () => {
    const { user, dados, push } = ativo()
    await titulo()
    await user.click(screen.getByRole('button', { name: 'Desligar neste telemóvel' }))
    expect(push.cancelar).toHaveBeenCalledTimes(1)
    expect(dados.removerSubscricao).toHaveBeenCalledWith(SUB.endpoint)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ativar lembretes' })).toBeInTheDocument())
  })
})
