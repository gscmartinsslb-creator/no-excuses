import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DadosContext, type Dados } from '../dados/contexto'
import { dadosFalsos } from '../test/dadosFalsos'
import { EnviarSugestao } from './EnviarSugestao'

function abrir(parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, {})
  const user = userEvent.setup()
  render(
    <DadosContext.Provider value={dados}>
      <EnviarSugestao />
    </DadosContext.Provider>,
  )
  return { dados, user }
}

const caixa = () => screen.getByLabelText('A tua mensagem')

describe('Enviar sugestão ou erro', () => {
  it('diz o que vai junto antes de enviar', () => {
    abrir()
    expect(screen.getByRole('heading', { name: 'Enviar sugestão ou erro' })).toBeInTheDocument()
    expect(screen.getByText(/Fica guardada com a tua conta \(para te podermos responder\), junto com a versão da app e o tipo de telemóvel/)).toBeInTheDocument()
  })

  it('envia o tipo, o texto e o contexto, e limpa a caixa quando corre bem', async () => {
    const { user, dados } = abrir()
    await user.click(screen.getByRole('radio', { name: 'Algo não funciona' }))
    await user.type(caixa(), 'O botão de guardar não responde.')
    expect(screen.getByText('32/2000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(dados.enviarSugestao).toHaveBeenCalledTimes(1)
    const enviada = vi.mocked(dados.enviarSugestao).mock.calls[0]![0]
    expect(enviada.tipo).toBe('problema')
    expect(enviada.texto).toBe('O botão de guardar não responde.')
    expect(enviada.contexto.userAgent).toBe(navigator.userAgent)
    expect(typeof enviada.contexto.versao).toBe('string')
    expect(await screen.findByText('Obrigado! A tua mensagem foi enviada.')).toBeInTheDocument()
    expect(caixa()).toHaveValue('')
  })

  it('texto curto não é enviado e explica porquê', async () => {
    const { user, dados } = abrir()
    await user.type(caixa(), 'curto')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(screen.getByText(/pelo menos 10/)).toBeInTheDocument()
    expect(dados.enviarSugestao).not.toHaveBeenCalled()
  })

  it('se o servidor recusar, mostra o erro e o texto fica na caixa', async () => {
    const limite = 'Já enviaste 5 mensagens nas últimas 24 horas. Tenta mais tarde.'
    const { user } = abrir({ enviarSugestao: async () => ({ ok: false, erro: limite }) })
    await user.type(caixa(), 'Uma sugestão qualquer aqui.')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(limite)
    expect(caixa()).toHaveValue('Uma sugestão qualquer aqui.')
  })

  it('dois toques seguidos enviam uma só vez', async () => {
    let resolver: (v: { ok: true; valor: null }) => void = () => {}
    const enviarSugestao = vi.fn(() => new Promise<{ ok: true; valor: null }>((r) => (resolver = r)))
    const { user } = abrir({ enviarSugestao })
    await user.type(caixa(), 'Uma sugestão qualquer aqui.')
    const botao = screen.getByRole('button', { name: 'Enviar' })
    await user.click(botao)
    await user.click(botao)
    resolver({ ok: true, valor: null })
    expect(enviarSugestao).toHaveBeenCalledTimes(1)
  })
})
