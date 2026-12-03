import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DadosContext, type Dados } from '../dados/contexto'
import { FRASES } from '../data/frases'
import { fraseDoDia } from '../motivacao/fraseDoDia'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { Motivacao } from './Motivacao'

const HOJE = new Date('2026-12-01T12:00:00Z')
const DO_DIA = fraseDoDia('2026-12-01', FRASES)
const OUTRA = FRASES.find((f) => f.id !== DO_DIA.id) as (typeof FRASES)[number]

function abrir(o: { parcial?: Partial<Dados>; base?: BaseFalsa; hoje?: Date } = {}) {
  const dados = dadosFalsos(o.parcial ?? {}, o.base ?? {})
  const user = userEvent.setup()
  const ui = (hoje: Date) => (
    <DadosContext.Provider value={dados}>
      <Motivacao hoje={hoje} />
    </DadosContext.Provider>
  )
  const r = render(ui(o.hoje ?? HOJE))
  return { dados, user, ...r, reabrir: (hoje: Date) => r.rerender(ui(hoje)) }
}

const frase = () => document.querySelector('.quote-text')?.textContent
const lista = () => screen.queryByRole('list', { name: 'Frases favoritas' })

describe('frase do dia', () => {
  it('começa na frase do dia e diz que é a frase do dia', async () => {
    abrir()
    expect(frase()).toBe(`“${DO_DIA.texto}”`)
    expect(screen.getByText('Frase do dia')).toBeInTheDocument()
    await screen.findByText(/Ainda não guardaste/)
  })

  it('com "Outra frase" mostra uma diferente e deixa de dizer que é a do dia', async () => {
    const { user } = abrir()
    await screen.findByText(/Ainda não guardaste/)
    await user.click(screen.getByRole('button', { name: 'Outra frase' }))
    expect(frase()).not.toBe(`“${DO_DIA.texto}”`)
    expect(screen.getByText('Outra frase', { selector: 'p' })).toBeInTheDocument()
  })

  it('à meia-noite (dia novo) a frase do dia muda sozinha', async () => {
    const { reabrir } = abrir()
    await screen.findByText(/Ainda não guardaste/)
    reabrir(new Date('2026-12-02T12:00:00Z'))
    expect(frase()).toBe(`“${fraseDoDia('2026-12-02', FRASES).texto}”`)
  })
})

describe('favoritas na conta', () => {
  it('mostra as favoritas que já estavam guardadas, a mais recente primeiro', async () => {
    abrir({ base: { favoritos: ['q7', 'q3'] } })
    const itens = await within(await screen.findByRole('list', { name: 'Frases favoritas' })).findAllByRole('listitem')
    expect(itens).toHaveLength(2)
    expect(itens[0]).toHaveTextContent(FRASES.find((f) => f.id === 'q7')!.texto)
    expect(itens[1]).toHaveTextContent(FRASES.find((f) => f.id === 'q3')!.texto)
  })

  it('guardar grava na conta, e a frase fica nas favoritas', async () => {
    const { user, dados } = abrir()
    await screen.findByText(/Ainda não guardaste/)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(dados.guardarFavorito).toHaveBeenCalledWith(DO_DIA.id)
    expect(screen.getByRole('button', { name: 'Guardada' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(screen.getByRole('list', { name: 'Frases favoritas' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('as favoritas ficam guardadas: ao voltar ao ecrã continuam lá', async () => {
    const { user, dados, unmount } = abrir()
    await screen.findByText(/Ainda não guardaste/)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    unmount()

    render(
      <DadosContext.Provider value={dados}>
        <Motivacao hoje={HOJE} />
      </DadosContext.Provider>,
    )
    expect(await screen.findByRole('button', { name: 'Guardada' })).toBeInTheDocument()
  })

  it('tirar uma favorita grava na conta', async () => {
    const { user, dados } = abrir({ base: { favoritos: [DO_DIA.id] } })
    await user.click(await screen.findByRole('button', { name: 'Guardada' }))
    expect(dados.removerFavorito).toHaveBeenCalledWith(DO_DIA.id)
    expect(screen.getByText(/Ainda não guardaste/)).toBeInTheDocument()
  })

  it('dá para tirar uma favorita diretamente da lista', async () => {
    const { user, dados } = abrir({ base: { favoritos: [OUTRA.id] } })
    await user.click(await screen.findByRole('button', { name: `Tirar das favoritas: ${OUTRA.texto}` }))
    expect(dados.removerFavorito).toHaveBeenCalledWith(OUTRA.id)
    expect(await screen.findByText(/Ainda não guardaste/)).toBeInTheDocument()
  })

  it('ignora favoritas cujo identificador já não existe na app', async () => {
    abrir({ base: { favoritos: ['q99999', DO_DIA.id] } })
    const itens = await within(await screen.findByRole('list', { name: 'Frases favoritas' })).findAllByRole('listitem')
    expect(itens).toHaveLength(1)
  })

  it('enquanto carrega, o botão Guardar fica inativo (para não gravar às cegas)', async () => {
    let terminar: () => void = () => {}
    abrir({
      parcial: {
        carregarFavoritos: () =>
          new Promise((resolve) => {
            terminar = () => resolve({ ok: true, valor: [] })
          }),
      },
    })
    expect(screen.getByText(/A carregar as tuas favoritas/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    terminar()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled())
  })
})

describe('quando algo falha', () => {
  it('se não conseguir carregar as favoritas, diz porquê e deixa tentar outra vez', async () => {
    const carregarFavoritos = vi
      .fn<Dados['carregarFavoritos']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
      .mockResolvedValueOnce({ ok: true, valor: [DO_DIA.id] })
    const { user } = abrir({ parcial: { carregarFavoritos } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    expect(frase()).toBe(`“${DO_DIA.texto}”`) // a frase continua visível

    await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(await screen.findByRole('button', { name: 'Guardada' })).toBeInTheDocument()
    expect(carregarFavoritos).toHaveBeenCalledTimes(2)
  })

  it('se guardar falhar, repõe o coração e mostra o erro', async () => {
    const { user } = abrir({
      parcial: { guardarFavorito: async () => ({ ok: false, erro: 'Atingiste o limite de 200 frases favoritas' }) },
    })
    await screen.findByText(/Ainda não guardaste/)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('limite de 200')
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText(/Ainda não guardaste/)).toBeInTheDocument()
  })

  it('se tirar falhar, a frase volta a aparecer nas favoritas', async () => {
    const { user } = abrir({
      base: { favoritos: [DO_DIA.id] },
      parcial: { removerFavorito: async () => ({ ok: false, erro: 'Sem ligação à internet.' }) },
    })
    await user.click(await screen.findByRole('button', { name: 'Guardada' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação')
    expect(screen.getByRole('button', { name: 'Guardada' })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Frases favoritas' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('um erro antigo desaparece quando se tenta outra vez', async () => {
    const guardarFavorito = vi
      .fn<Dados['guardarFavorito']>()
      .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet.' })
      .mockResolvedValueOnce({ ok: true, valor: null })
    const { user } = abrir({ parcial: { guardarFavorito } })
    await screen.findByText(/Ainda não guardaste/)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Guardada' })).toBeInTheDocument()
  })

  it('toques repetidos e rápidos no mesmo botão só gravam uma vez', async () => {
    let terminar: () => void = () => {}
    const guardarFavorito = vi.fn<Dados['guardarFavorito']>(
      () =>
        new Promise((resolve) => {
          terminar = () => resolve({ ok: true, valor: null })
        }),
    )
    const { user } = abrir({ parcial: { guardarFavorito } })
    await screen.findByText(/Ainda não guardaste/)
    const botao = screen.getByRole('button', { name: 'Guardar' })
    await user.tripleClick(botao)
    terminar()
    await waitFor(() => expect(guardarFavorito).toHaveBeenCalledTimes(1))
    expect(lista()).toBeInTheDocument()
  })
})
