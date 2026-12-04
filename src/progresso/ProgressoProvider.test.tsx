import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext, type Dados } from '../dados/contexto'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { ProgressoContext, useProgresso } from './contexto'
import { ProgressoProvider } from './ProgressoProvider'

/** Mostra o resumo e expõe as ações num ecrã mínimo, para testar o provider sem o resto da app. */
function Sonda() {
  const p = useProgresso()
  return (
    <div>
      <p data-testid="streak">{p.resumo.streak}</p>
      <p data-testid="treinos">{p.resumo.totalTreinos}</p>
      <p data-testid="gravar">{String(p.aGravar)}</p>
      <p data-testid="erro">{p.erroAcao ?? ''}</p>
      <button onClick={() => void p.marcarHoje('Empurrar')}>marcar</button>
      <button onClick={() => void p.desfazerHoje()}>desfazer</button>
      <button onClick={() => void p.registarSerie('Empurrar', { exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 })}>
        serie
      </button>
      <button onClick={() => void p.apagarSerie('supino-plano', 1)}>apagar</button>
    </div>
  )
}

function abrir(parcial: Partial<Dados> = {}, base: BaseFalsa = {}, hoje = '2026-12-01') {
  const dados = dadosFalsos(parcial, base)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const auth = authFalso()
  const vista = render(
    <AuthContext.Provider value={auth}>
      <DadosContext.Provider value={dados}>
        <ProgressoProvider hoje={hoje} meta={2} inicio="2026-11-30">
          <Sonda />
        </ProgressoProvider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user, auth, vista }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('ProgressoProvider', () => {
  it('só mostra o conteúdo depois de ler os treinos', async () => {
    abrir()
    expect(await screen.findByTestId('streak')).toHaveTextContent('0')
  })

  it('não deixa usar o hook fora do provider', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Sonda />)).toThrow(/dentro de <ProgressoProvider>/)
    erro.mockRestore()
  })

  it('o contexto está exposto', () => {
    expect(ProgressoContext).toBeDefined()
  })

  describe('marcar o treino de hoje', () => {
    it('aparece logo (sem esperar pelo servidor) e fica gravado', async () => {
      let terminar: () => void = () => {}
      const marcarTreino = vi.fn<Dados['marcarTreino']>(
        () =>
          new Promise((resolve) => {
            terminar = () => resolve({ ok: true, valor: null })
          }),
      )
      const { user, dados } = abrir({ marcarTreino })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('marcar'))
      expect(screen.getByTestId('streak')).toHaveTextContent('1') // otimista
      expect(screen.getByTestId('gravar')).toHaveTextContent('true')
      expect(dados.marcarTreino).toHaveBeenCalledWith('2026-12-01', 'Empurrar')

      await act(async () => terminar())
      expect(screen.getByTestId('gravar')).toHaveTextContent('false')
      expect(screen.getByTestId('streak')).toHaveTextContent('1')
    })

    it('se o servidor falhar, repõe o estado verdadeiro e mostra o erro', async () => {
      const { user } = abrir({
        marcarTreino: async () => ({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' }),
      })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('marcar'))
      expect(await screen.findByText('Sem ligação à internet. Tenta outra vez.')).toBeInTheDocument()
      expect(screen.getByTestId('streak')).toHaveTextContent('0')
      expect(screen.getByTestId('treinos')).toHaveTextContent('0')
      expect(screen.getByTestId('gravar')).toHaveTextContent('false')
    })

    it('o erro desaparece na tentativa seguinte', async () => {
      const marcarTreino = vi
        .fn<Dados['marcarTreino']>()
        .mockResolvedValueOnce({ ok: false, erro: 'falhou' })
        .mockResolvedValueOnce({ ok: true, valor: null })
      const { user } = abrir({ marcarTreino })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('marcar'))
      expect(await screen.findByText('falhou')).toBeInTheDocument()
      await user.click(screen.getByText('marcar'))
      expect(screen.getByTestId('erro')).toHaveTextContent('')
      expect(screen.getByTestId('streak')).toHaveTextContent('1')
    })

    it('ignora pedidos repetidos enquanto um está a decorrer', async () => {
      let terminar: () => void = () => {}
      const marcarTreino = vi.fn<Dados['marcarTreino']>(
        () =>
          new Promise((resolve) => {
            terminar = () => resolve({ ok: true, valor: null })
          }),
      )
      const { dados } = abrir({ marcarTreino })
      const marcar = await screen.findByText('marcar')
      await act(async () => {
        marcar.click()
        marcar.click()
        marcar.click()
      })
      expect(dados.marcarTreino).toHaveBeenCalledTimes(1)
      await act(async () => terminar())
    })

    it('marcar um dia que já tem treino não o duplica', async () => {
      const { user } = abrir({}, { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 0, series: 0 }] })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('marcar'))
      expect(screen.getByTestId('treinos')).toHaveTextContent('1')
    })
  })

  describe('desfazer o treino de hoje', () => {
    it('tira o treino sem séries', async () => {
      const { user, dados } = abrir({}, { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 0, series: 0 }] })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('desfazer'))
      expect(screen.getByTestId('treinos')).toHaveTextContent('0')
      expect(dados.desfazerTreino).toHaveBeenCalledWith('2026-12-01')
    })

    it('se o servidor recusar (já tem séries), volta a ler a verdade e o treino fica', async () => {
      const { user } = abrir(
        { desfazerTreino: async () => ({ ok: true, valor: false }) },
        { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 0, series: 0 }] },
      )
      await screen.findByTestId('streak')
      await user.click(screen.getByText('desfazer'))
      await vi.waitFor(() => expect(screen.getByTestId('treinos')).toHaveTextContent('1'))
    })

    it('nunca apaga localmente um treino que tem séries', async () => {
      const { user, dados } = abrir({}, { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 2, series: 5 }] })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('desfazer'))
      await vi.waitFor(() => expect(dados.desfazerTreino).toHaveBeenCalled())
      expect(screen.getByTestId('treinos')).toHaveTextContent('1')
    })

    it('se falhar, mostra o erro e repõe o treino', async () => {
      const { user } = abrir(
        { desfazerTreino: async () => ({ ok: false, erro: 'falhou' }) },
        { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 0, series: 0 }] },
      )
      await screen.findByTestId('streak')
      await user.click(screen.getByText('desfazer'))
      expect(await screen.findByText('falhou')).toBeInTheDocument()
      await vi.waitFor(() => expect(screen.getByTestId('treinos')).toHaveTextContent('1'))
    })
  })

  describe('registar séries', () => {
    it('a primeira série faz o treino de hoje existir logo', async () => {
      const { user, dados } = abrir()
      await screen.findByTestId('streak')
      await user.click(screen.getByText('serie'))
      expect(dados.registarSerie).toHaveBeenCalledWith('2026-12-01', 'Empurrar', {
        exercicioKey: 'supino-plano',
        numero: 1,
        reps: 8,
        pesoKg: 60,
      })
      expect(screen.getByTestId('treinos')).toHaveTextContent('1')
    })

    it('séries seguidas juntam-se num único pedido de atualização', async () => {
      const { user, dados } = abrir()
      await screen.findByTestId('streak')
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(1)

      await user.click(screen.getByText('serie'))
      await user.click(screen.getByText('serie'))
      await user.click(screen.getByText('serie'))
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(1) // ainda a esperar

      await act(async () => {
        vi.advanceTimersByTime(700)
      })
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(2) // um só pedido para as três séries
    })

    it('uma série falhada não agenda atualização nem mexe no treino', async () => {
      const { user, dados } = abrir({ registarSerie: async () => ({ ok: false, erro: 'falhou' }) })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('serie'))
      await act(async () => {
        vi.advanceTimersByTime(1000)
      })
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('treinos')).toHaveTextContent('0')
    })

    it('apagar uma série atualiza o resumo', async () => {
      const { user, dados } = abrir()
      await screen.findByTestId('streak')
      await user.click(screen.getByText('apagar'))
      expect(dados.apagarSerie).toHaveBeenCalledWith('2026-12-01', 'supino-plano', 1)
      await act(async () => {
        vi.advanceTimersByTime(700)
      })
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(2)
    })

    it('se a atualização falhar, mantém o que já mostrava', async () => {
      const carregarTreinos = vi
        .fn<Dados['carregarTreinos']>()
        .mockResolvedValueOnce({ ok: true, valor: [{ data: '2026-11-30', planoDia: null, exercicios: 0, series: 0 }] })
        .mockResolvedValue({ ok: false, erro: 'falhou' })
      const { user } = abrir({ carregarTreinos })
      await screen.findByTestId('streak')
      await user.click(screen.getByText('apagar'))
      await act(async () => {
        vi.advanceTimersByTime(700)
      })
      expect(screen.getByTestId('treinos')).toHaveTextContent('1')
    })
  })

  describe('erros ao carregar', () => {
    it('mostra o erro e permite tentar de novo', async () => {
      const carregarTreinos = vi
        .fn<Dados['carregarTreinos']>()
        .mockResolvedValueOnce({ ok: false, erro: 'Sem ligação à internet. Tenta outra vez.' })
        .mockResolvedValueOnce({ ok: true, valor: [] })
      const { user } = abrir({ carregarTreinos })
      expect(await screen.findByRole('alert')).toHaveTextContent('Sem ligação à internet.')
      expect(screen.queryByTestId('streak')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
      expect(await screen.findByTestId('streak')).toBeInTheDocument()
    })

    it('a mudança de dia recalcula o resumo sem voltar a carregar', async () => {
      const dados = dadosFalsos({}, { treinos: [{ data: '2026-12-01', planoDia: null, exercicios: 0, series: 0 }] })
      const auth = authFalso()
      const vista = render(
        <AuthContext.Provider value={auth}>
          <DadosContext.Provider value={dados}>
            <ProgressoProvider hoje="2026-12-01" meta={2} inicio="2026-11-30">
              <Sonda />
            </ProgressoProvider>
          </DadosContext.Provider>
        </AuthContext.Provider>,
      )
      expect(await screen.findByTestId('streak')).toHaveTextContent('1')

      vista.rerender(
        <AuthContext.Provider value={auth}>
          <DadosContext.Provider value={dados}>
            <ProgressoProvider hoje="2026-12-02" meta={2} inicio="2026-11-30">
              <Sonda />
            </ProgressoProvider>
          </DadosContext.Provider>
        </AuthContext.Provider>,
      )
      expect(screen.getByTestId('streak')).toHaveTextContent('1')
      expect(dados.carregarTreinos).toHaveBeenCalledTimes(1)
    })
  })
})

describe('meta de cada semana', () => {
  it('quem mudou de plano esta semana continua com a meta antiga até segunda-feira', async () => {
    const dados = dadosFalsos({}, { metasDoPlano: [{ desde: '2026-11-01', dias: 2 }, { desde: '2026-12-01', dias: 3 }] })
    function Meta() {
      return <p data-testid="meta">{useProgresso().resumo.semanaAtual.meta}</p>
    }
    render(
      <AuthContext.Provider value={authFalso()}>
        <DadosContext.Provider value={dados}>
          <ProgressoProvider hoje="2026-12-02" meta={3} inicio="2026-11-02">
            <Meta />
          </ProgressoProvider>
        </DadosContext.Provider>
      </AuthContext.Provider>,
    )
    expect((await screen.findByTestId('meta')).textContent).toBe('2')
    expect(dados.carregarMetasDoPlano).toHaveBeenCalled()
  })

  it('se o histórico de planos não carregar, usa a meta atual (a app não pára)', async () => {
    const dados = dadosFalsos({ carregarMetasDoPlano: async () => ({ ok: false, erro: 'sem rede' }) }, {})
    function Meta() {
      return <p data-testid="meta">{useProgresso().resumo.semanaAtual.meta}</p>
    }
    render(
      <AuthContext.Provider value={authFalso()}>
        <DadosContext.Provider value={dados}>
          <ProgressoProvider hoje="2026-12-02" meta={3} inicio="2026-11-02">
            <Meta />
          </ProgressoProvider>
        </DadosContext.Provider>
      </AuthContext.Provider>,
    )
    expect((await screen.findByTestId('meta')).textContent).toBe('3')
  })
})
