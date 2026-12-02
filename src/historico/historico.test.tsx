import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { PlanoContext } from '../plano/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'

/* Calendário, notas, registo de um dia anterior e séries por músculo (Fase 3). Hoje = terça, 2026-12-01. */

const TERCA = new Date('2026-12-01T12:00:00Z')

function abrir(base: BaseFalsa = {}, parcial: Partial<Dados> = {}) {
  const dados = dadosFalsos(parcial, base)
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <MemoryRouter initialEntries={['/conquistas']}>
            <App hoje={TERCA} inicio="2026-11-01" />
          </MemoryRouter>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return dados
}

const treino = (data: string, series = 2) => ({ data, planoDia: 'Empurrar', exercicios: 1, series })
const serie = (data: string, numero: number, reps: number, pesoKg: number, exercicioKey = 'supino-plano') => ({
  data,
  exercicioKey,
  numero,
  reps,
  pesoKg,
})

async function calendario() {
  return screen.findByRole('group', { name: 'Dias de dezembro de 2026' })
}

async function irParaNovembro(user: ReturnType<typeof userEvent.setup>) {
  await calendario()
  await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
  return screen.findByRole('group', { name: 'Dias de novembro de 2026' })
}

describe('calendário de treinos', () => {
  it('mostra o mês de hoje, marca os dias com treino e conta-os', async () => {
    abrir({ treinos: [treino('2026-12-01'), treino('2026-11-28')] })
    const grelha = await calendario()
    expect(within(grelha).getByRole('button', { name: /terça-feira, 1 de dezembro, com treino, hoje/ })).toBeInTheDocument()
    expect(within(grelha).getByRole('button', { name: /quarta-feira, 2 de dezembro$/ })).toBeDisabled()
    expect(screen.getByText('1 treino neste mês.')).toBeInTheDocument()
  })

  it('navega para o mês anterior e não deixa passar do mês de hoje', async () => {
    const user = userEvent.setup()
    abrir({ treinos: [treino('2026-11-28')] })
    await calendario()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    const grelha = await screen.findByRole('group', { name: 'Dias de novembro de 2026' })
    expect(within(grelha).getByRole('button', { name: /28 de novembro, com treino/ })).toBeInTheDocument()
    expect(screen.getByText('1 treino neste mês.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
  })

  it('tocar num dia mostra os exercícios e as séries desse dia', async () => {
    const user = userEvent.setup()
    abrir({
      treinos: [treino('2026-11-28')],
      series: [serie('2026-11-28', 1, 8, 60), serie('2026-11-28', 2, 6, 62.5)],
    })
    const grelha = await irParaNovembro(user)
    await user.click(within(grelha).getByRole('button', { name: /28 de novembro, com treino/ }))
    const detalhe = await screen.findByLabelText(/Detalhe de sábado, 28 de novembro/)
    expect(await within(detalhe).findByText('Supino plano com barra')).toBeInTheDocument()
    expect(within(detalhe).getByText('60 kg × 8 · 62,5 kg × 6')).toBeInTheDocument()
  })

  it('escrever uma nota guarda-a ao sair do campo e volta a aparecer depois', async () => {
    const user = userEvent.setup()
    const dados = abrir({ treinos: [treino('2026-11-28')], series: [serie('2026-11-28', 1, 8, 60)] })
    const grelha = await irParaNovembro(user)
    await user.click(within(grelha).getByRole('button', { name: /28 de novembro, com treino/ }))
    const campo = await screen.findByLabelText('Nota')
    await user.type(campo, 'Banco na 3.ª marca')
    await user.tab()
    await waitFor(() => expect(dados.guardarNota).toHaveBeenCalledWith('2026-11-28', 'supino-plano', 'Banco na 3.ª marca'))
    expect(await screen.findByText('Nota guardada')).toBeInTheDocument()
    // Fechar e abrir o dia: a nota continua lá.
    const botao = within(grelha).getByRole('button', { name: /28 de novembro, com treino/ })
    await user.click(botao)
    await user.click(botao)
    expect(await screen.findByLabelText('Nota')).toHaveValue('Banco na 3.ª marca')
  })

  it('um dia dos últimos 7 dias sem treino deixa registar séries nesse dia', async () => {
    const user = userEvent.setup()
    const dados = abrir()
    const grelha = await irParaNovembro(user)
    await user.click(within(grelha).getByRole('button', { name: /sábado, 28 de novembro/ }))
    await user.click(await screen.findByRole('button', { name: 'Registar o treino deste dia' }))
    await screen.findAllByLabelText('Carga em kg, série 1')
    await user.type(screen.getAllByLabelText('Carga em kg, série 1')[0] as HTMLElement, '60')
    await user.type(screen.getAllByLabelText('Repetições, série 1')[0] as HTMLElement, '8')
    await user.tab()
    await waitFor(() =>
      expect(dados.registarSerie).toHaveBeenCalledWith('2026-11-28', 'Empurrar', {
        exercicioKey: 'supino-plano',
        numero: 1,
        reps: 8,
        pesoKg: 60,
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Concluir' }))
    // O dia passa a ter treino no calendário.
    expect(await within(grelha).findByRole('button', { name: /28 de novembro, com treino/ })).toBeInTheDocument()
  })

  it('um dia com mais de 7 dias sem treino explica que já não dá para registar', async () => {
    const user = userEvent.setup()
    abrir()
    await calendario()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    const novembro = await screen.findByRole('group', { name: 'Dias de novembro de 2026' })
    await user.click(within(novembro).getByRole('button', { name: /sábado, 21 de novembro/ }))
    expect(await screen.findByText(/Só se pode registar treinos dos últimos 7 dias/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registar o treino deste dia' })).not.toBeInTheDocument()
  })
})

describe('séries por músculo', () => {
  it('mostra esta semana e a passada por grupo', async () => {
    abrir({
      series: [
        serie('2026-12-01', 1, 8, 60),
        serie('2026-12-01', 2, 8, 60),
        serie('2026-11-24', 1, 8, 60),
        serie('2026-11-24', 1, 8, 40, 'remada-barra'),
      ],
    })
    const lista = await screen.findByRole('list', { name: 'Séries por grupo muscular' })
    const peito = within(lista).getByText('Peito').closest('li') as HTMLElement
    expect(peito).toHaveTextContent('2 esta semana · 1 na passada')
    const costas = within(lista).getByText('Costas').closest('li') as HTMLElement
    expect(costas).toHaveTextContent('0 esta semana · 1 na passada')
  })

  it('sem séries diz que ainda não há nada', async () => {
    abrir()
    expect(await screen.findByText(/Ainda não há séries registadas nesta semana nem na passada/)).toBeInTheDocument()
  })
})
