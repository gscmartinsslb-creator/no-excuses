import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Desafio } from '../amigos/tipos'
import { DadosContext, type Dados } from '../dados/contexto'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { AmigosEDesafios } from './AmigosEDesafios'

function abrir(o: { parcial?: Partial<Dados>; social?: BaseFalsa['social'] } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, o.social ? { social: o.social } : {})
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <AmigosEDesafios hoje="2026-12-03" />
    </DadosContext.Provider>,
  )
  return { dados, user }
}

const COM_CONSENTIMENTO = { consentimento: true, codigosConhecidos: { QWER2345: 'Diogo' } }
const bruno = { id: 'f1', nome: 'Bruno', diasNaSemana: 2, diasNoMes: 1, metaSemanal: 3 }

describe('consentimento', () => {
  it('sem consentimento explica o que se partilha e não mostra código', async () => {
    const { dados, user } = abrir()
    expect(await screen.findByText(/Nunca veem pesos, comida, sono, medidas nem notas/)).toBeInTheDocument()
    expect(screen.queryByText('ABCD2345')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Aceito partilhar com amigos' }))
    expect(await screen.findByText('ABCD2345')).toBeInTheDocument()
    expect(dados.darConsentimentoSocial).toHaveBeenCalledTimes(1)
  })

  it('um erro ao carregar mostra a mensagem e deixa tentar outra vez', async () => {
    const { user } = abrir({
      parcial: { carregarSocial: async () => ({ ok: false, erro: 'Sem ligação.' }) },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação.')
    expect(screen.getByRole('button', { name: 'Tentar outra vez' })).toBeInTheDocument()
    void user
  })
})

describe('amigos', () => {
  it('mostra os amigos só com contagens', async () => {
    abrir({ social: { ...COM_CONSENTIMENTO, amigos: [bruno] } })
    const lista = await screen.findByRole('list', { name: 'Os teus amigos' })
    expect(within(lista).getByText('Bruno')).toBeInTheDocument()
    expect(lista).toHaveTextContent('2 dias esta semana (meta 3)')
    expect(lista).toHaveTextContent('1 dia este mês')
  })

  it('pede amizade com um código (minúsculas e espaços) e mostra o pedido enviado', async () => {
    const { dados, user } = abrir({ social: COM_CONSENTIMENTO })
    await user.type(await screen.findByLabelText('Código de um amigo'), ' qwer2345 ')
    await user.click(screen.getByRole('button', { name: 'Pedir amizade' }))
    expect(await screen.findByText(/Pedido enviado/)).toBeInTheDocument()
    expect(dados.pedirAmizade).toHaveBeenCalledWith('qwer2345')
    expect(await screen.findByText('Diogo')).toBeInTheDocument()
  })

  it('código desconhecido dá uma mensagem de erro e não limpa o campo', async () => {
    const { user } = abrir({ social: COM_CONSENTIMENTO })
    await user.type(await screen.findByLabelText('Código de um amigo'), 'ZZZZZZZZ')
    await user.click(screen.getByRole('button', { name: 'Pedir amizade' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não encontrámos esse código')
    expect(screen.getByLabelText('Código de um amigo')).toHaveValue('ZZZZZZZZ')
  })

  it('aceita um pedido recebido', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, recebidos: [{ id: 'f9', nome: 'Carla' }] } })
    await user.click(await screen.findByRole('button', { name: 'Aceitar o pedido de Carla' }))
    expect(dados.responderPedidoDeAmizade).toHaveBeenCalledWith('f9', true)
    const lista = await screen.findByRole('list', { name: 'Os teus amigos' })
    expect(within(lista).getByText('Carla')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Pedidos de amizade recebidos' })).not.toBeInTheDocument()
  })

  it('recusa um pedido recebido', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, recebidos: [{ id: 'f9', nome: 'Carla' }] } })
    await user.click(await screen.findByRole('button', { name: 'Recusar o pedido de Carla' }))
    expect(dados.responderPedidoDeAmizade).toHaveBeenCalledWith('f9', false)
    await waitFor(() => expect(screen.queryByText(/quer ser teu amigo/)).not.toBeInTheDocument())
  })

  it('remover um amigo pede confirmação', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, amigos: [bruno] } })
    await user.click(await screen.findByRole('button', { name: 'Remover Bruno dos amigos' }))
    expect(dados.removerAmigo).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Não' }))
    expect(dados.removerAmigo).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Remover Bruno dos amigos' }))
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    expect(dados.removerAmigo).toHaveBeenCalledWith('f1')
    await waitFor(() => expect(screen.queryByText('Bruno')).not.toBeInTheDocument())
  })

  it('toques duplos no mesmo pedido só chamam o servidor uma vez', async () => {
    let resolver: (v: { ok: true; valor: boolean }) => void = () => {}
    const responder = vi.fn(() => new Promise<{ ok: true; valor: boolean }>((r) => (resolver = r)))
    const { user } = abrir({
      social: { ...COM_CONSENTIMENTO, recebidos: [{ id: 'f9', nome: 'Carla' }] },
      parcial: { responderPedidoDeAmizade: responder },
    })
    const botao = await screen.findByRole('button', { name: 'Aceitar o pedido de Carla' })
    await user.click(botao)
    await user.click(botao)
    expect(responder).toHaveBeenCalledTimes(1)
    resolver({ ok: true, valor: true })
  })

  it('mudar o código mostra o novo', async () => {
    const { user } = abrir({ social: COM_CONSENTIMENTO })
    await screen.findByText('ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Mudar código' }))
    expect(await screen.findByText(/Código novo/)).toBeInTheDocument()
    expect(screen.queryByText('ABCD2345')).not.toBeInTheDocument()
  })
})

describe('desafios', () => {
  const convite: Desafio = {
    id: 'd1', nome: 'Dezembro', inicio: '2026-12-01', fim: '2026-12-31', meu: false, estado: 'convidado', criador: 'Bruno', membros: [],
  }
  const dentro: Desafio = {
    ...convite, id: 'd2', nome: 'Natal', estado: 'dentro', meu: true,
    membros: [{ nome: 'Bruno', eu: false, dias: 4 }, { nome: 'Tu', eu: true, dias: 2 }],
  }

  it('um convite mostra quem convidou, mas não o ranking', async () => {
    abrir({ social: { ...COM_CONSENTIMENTO, desafios: [convite] } })
    expect(await screen.findByText('Bruno convidou-te.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /Classificação/ })).not.toBeInTheDocument()
  })

  it('entrar num desafio mostra a classificação', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, desafios: [convite] } })
    await user.click(await screen.findByRole('button', { name: 'Entrar no desafio Dezembro' }))
    expect(dados.responderDesafio).toHaveBeenCalledWith('d1', true)
    expect(await screen.findByRole('list', { name: 'Classificação de Dezembro' })).toBeInTheDocument()
  })

  it('mostra a classificação só com nomes e dias; a dona pode apagar', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, desafios: [dentro] } })
    const ranking = await screen.findByRole('list', { name: 'Classificação de Natal' })
    expect(ranking).toHaveTextContent('Bruno: 4 dias')
    expect(ranking).toHaveTextContent('Tu (tu): 2 dias')
    await user.click(screen.getByRole('button', { name: 'Apagar o desafio Natal' }))
    expect(dados.sairDoDesafio).toHaveBeenCalledWith('d2')
  })

  it('quem não criou só sai', async () => {
    abrir({ social: { ...COM_CONSENTIMENTO, desafios: [{ ...dentro, meu: false }] } })
    expect(await screen.findByRole('button', { name: 'Sair do desafio Natal' })).toBeInTheDocument()
  })

  it('cria um desafio com amigos e as datas por omissão (hoje até ao fim do mês)', async () => {
    const { dados, user } = abrir({ social: { ...COM_CONSENTIMENTO, amigos: [bruno] } })
    await user.click(await screen.findByRole('button', { name: 'Criar um desafio' }))
    await user.type(screen.getByLabelText('Nome do desafio'), '  Dezembro forte ')
    await user.click(screen.getByLabelText('Bruno'))
    await user.click(screen.getByRole('button', { name: 'Criar desafio' }))
    expect(dados.criarDesafio).toHaveBeenCalledWith({ nome: 'Dezembro forte', inicio: '2026-12-03', fim: '2026-12-31', amigosIds: ['f1'] })
    expect(await screen.findByText('Desafio criado.')).toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Classificação de Dezembro forte' })).toBeInTheDocument()
  })

  it('não cria sem nome nem com datas inválidas', async () => {
    const { dados, user } = abrir({ social: COM_CONSENTIMENTO })
    await user.click(await screen.findByRole('button', { name: 'Criar um desafio' }))
    await user.click(screen.getByRole('button', { name: 'Criar desafio' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Dá um nome')
    await user.type(screen.getByLabelText('Nome do desafio'), 'X')
    const fim = screen.getByLabelText('Último dia')
    await user.clear(fim)
    await user.type(fim, '2027-03-30')
    await user.click(screen.getByRole('button', { name: 'Criar desafio' }))
    expect(screen.getByRole('alert')).toHaveTextContent('62 dias')
    expect(dados.criarDesafio).not.toHaveBeenCalled()
  })
})
