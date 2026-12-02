import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { DadosContext } from '../dados/contexto'
import { PreferenciasTreino } from './PreferenciasTreino'
import { PlanoContext } from '../plano/contexto'
import { Treino } from '../pages/Treino'
import { ProgressoProvider } from '../progresso/ProgressoProvider'
import { authFalso } from '../test/authFalso'
import { dadosFalsos, type BaseFalsa } from '../test/dadosFalsos'
import { PLANO_DE_TESTE } from '../test/planoDeTeste'
import { tocarSom } from './alerta'
import { CalculadoraDeDiscos } from './CalculadoraDeDiscos'
import { DescansoProvider } from './DescansoProvider'
import { useEcraLigado } from './ecraLigado'
import { PREFERENCIAS_POR_OMISSAO } from './preferencias'
import { TemporizadorDescanso } from './TemporizadorDescanso'

const TERCA = new Date('2026-12-01T12:00:00Z')

function abrir(base: BaseFalsa = {}) {
  const dados = dadosFalsos({}, base)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dados}>
        <PlanoContext.Provider value={PLANO_DE_TESTE}>
          <ProgressoProvider hoje="2026-12-01" meta={2} inicio="2026-11-30">
            <DescansoProvider>
              <Treino hoje={TERCA} />
              <TemporizadorDescanso />
            </DescansoProvider>
          </ProgressoProvider>
        </PlanoContext.Provider>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { dados, user }
}

const carga = (n: number) => screen.findByLabelText(`Carga em kg, série ${n}`, {}, { timeout: 4000 })
const reps = (n: number) => screen.getByLabelText(`Repetições, série ${n}`)

/** Escreve e guarda a série n do supino (sai da linha). */
async function guardarSerie(user: ReturnType<typeof userEvent.setup>, n: number, kg: string, r: string) {
  await user.clear(await carga(n))
  await user.type(await carga(n), kg)
  await user.tab()
  await user.clear(reps(n))
  await user.type(reps(n), r)
  await user.tab()
  await screen.findByText(`Série ${n} guardada`)
}

const relogio = () => screen.getByRole('timer')

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
  Reflect.deleteProperty(navigator, 'vibrate')
})

describe('temporizador de descanso', () => {
  it('guardar uma série nova começa o descanso do exercício (1:30 no supino)', async () => {
    const { user } = abrir()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    await guardarSerie(user, 1, '60', '8')
    expect(relogio()).toHaveTextContent('1:30')
    expect(screen.getByRole('region', { name: 'Descanso entre séries' })).toBeInTheDocument()
  })

  it('o relógio anda e +15 s / −15 s / Saltar funcionam', async () => {
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(relogio()).toHaveTextContent(/1:2[01]/)

    await user.click(screen.getByRole('button', { name: 'Mais 15 segundos' }))
    expect(relogio()).toHaveTextContent(/1:3[45]/)
    await user.click(screen.getByRole('button', { name: 'Menos 15 segundos' }))
    expect(relogio()).toHaveTextContent(/1:2[01]/)

    await user.click(screen.getByRole('button', { name: 'Saltar' }))
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('editar uma série já guardada não recomeça o descanso', async () => {
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(relogio()).toHaveTextContent(/1:00|0:59/)
    await user.clear(reps(1))
    await user.type(reps(1), '9')
    await user.tab()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(relogio()).not.toHaveTextContent('1:30')
    expect(relogio()).toHaveTextContent(/0:[0-5]\d|1:00/)
  })

  it('no fim avisa no ecrã, vibra e depois desaparece sozinho', async () => {
    const vibrar = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrar })
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(91_000)
    })
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.getByText(/Descanso terminado/)).toBeInTheDocument()
    expect(vibrar).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(7000)
    })
    expect(screen.queryByText(/Descanso terminado/)).not.toBeInTheDocument()
  })

  it('com a vibração desligada não vibra', async () => {
    const vibrar = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrar })
    localStorage.setItem('no-excuses:preferencias-treino', JSON.stringify({ ...PREFERENCIAS_POR_OMISSAO, vibracao: false }))
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(91_000)
    })
    expect(screen.getByText(/Descanso terminado/)).toBeInTheDocument()
    expect(vibrar).not.toHaveBeenCalled()
  })

  it('com o descanso automático desligado, guardar não começa nada', async () => {
    localStorage.setItem(
      'no-excuses:preferencias-treino',
      JSON.stringify({ ...PREFERENCIAS_POR_OMISSAO, descansoAutomatico: false }),
    )
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('continua depois de recarregar a página (a hora de fim fica guardada)', async () => {
    const { user } = abrir()
    await guardarSerie(user, 1, '60', '8')
    const guardado = JSON.parse(localStorage.getItem('no-excuses:descanso') ?? 'null') as { fimEm: number; total: number }
    expect(guardado.total).toBe(90)
    expect(guardado.fimEm).toBeGreaterThan(Date.now())
  })
})

describe('terminar o treino', () => {
  it('o botão só aparece depois de haver séries e abre o resumo (e pára o descanso)', async () => {
    const { user } = abrir()
    await carga(1)
    expect(screen.queryByRole('button', { name: 'Terminar treino' })).not.toBeInTheDocument()

    await guardarSerie(user, 1, '60', '8')
    await guardarSerie(user, 2, '62,5', '6')
    expect(relogio()).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Terminar treino' }))

    const resumo = screen.getByRole('region', { name: 'Treino terminado' })
    expect(resumo).toHaveTextContent('Séries2')
    expect(resumo).toHaveTextContent('Exercícios1')
    expect(resumo).toHaveTextContent('Volume855 kg')
    expect(resumo).toHaveTextContent('+55 XP')
    expect(resumo).toHaveTextContent('Meta da semana: 1 de 2')
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Terminar treino' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('region', { name: 'Treino terminado' })).not.toBeInTheDocument()
  })

  it('mostra a duração desde a primeira série e os recordes batidos hoje', async () => {
    const { user } = abrir({
      historico: [
        { exercicioKey: 'supino-plano', data: '2026-11-24', pesoKg: 60, reps: 8 },
        { exercicioKey: 'supino-plano', data: '2026-12-01', pesoKg: 65, reps: 5 },
      ],
    })
    await guardarSerie(user, 1, '65', '5')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25 * 60_000)
    })
    await user.click(screen.getByRole('button', { name: 'Terminar treino' }))
    const resumo = screen.getByRole('region', { name: 'Treino terminado' })
    expect(resumo).toHaveTextContent(/Duração2[45] min/)
    expect(resumo).toHaveTextContent('Bateste 1 recorde')
    expect(resumo).toHaveTextContent('Supino plano com barra: 65 kg')
  })
})

describe('calculadora de discos', () => {
  it('diz quantos discos pôr de cada lado', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<CalculadoraDeDiscos />)
    expect(screen.getByText('Escreve a carga total que queres levantar.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Carga total (kg)'), '82,5')
    expect(screen.getByRole('status')).toHaveTextContent('Em cada lado: 25 + 5 + 1,25 kg.')
    await user.selectOptions(screen.getByLabelText('Barra'), '15')
    expect(screen.getByRole('status')).toHaveTextContent('Em cada lado: 25 + 5 + 2,5 + 1,25 kg.')
    await user.clear(screen.getByLabelText('Carga total (kg)'))
    await user.type(screen.getByLabelText('Carga total (kg)'), '10')
    expect(screen.getByRole('status')).toHaveTextContent('Isso é menos do que a barra (15 kg).')
  })
})

describe('preferências do treino', () => {
  it('guardam-se neste telemóvel e voltam a aparecer', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { unmount } = render(<PreferenciasTreino />)
    const som = screen.getByRole('checkbox', { name: /som/i })
    expect(som).toBeChecked()
    await user.click(som)
    expect(som).not.toBeChecked()
    expect(JSON.parse(localStorage.getItem('no-excuses:preferencias-treino') ?? '{}')).toMatchObject({ som: false })
    unmount()
    render(<PreferenciasTreino />)
    expect(screen.getByRole('checkbox', { name: /som/i })).not.toBeChecked()
    expect(screen.getAllByRole('checkbox')).toHaveLength(4)
  })
})

describe('ecrã ligado', () => {
  it('pede o bloqueio do ecrã enquanto está aberto e larga-o ao sair', async () => {
    const libertar = vi.fn(async () => {})
    const pedir = vi.fn(async () => ({ release: libertar, released: false }))
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: pedir } })
    try {
      const { unmount } = renderHook(() => useEcraLigado(true))
      await act(async () => {})
      expect(pedir).toHaveBeenCalledWith('screen')
      unmount()
      await act(async () => {})
      expect(libertar).toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock')
    }
  })

  it('desligado, não pede nada; e sem suporte não rebenta', async () => {
    const pedir = vi.fn()
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: pedir } })
    try {
      renderHook(() => useEcraLigado(false))
      expect(pedir).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock')
    }
    expect(() => renderHook(() => useEcraLigado(true))).not.toThrow()
  })
})

describe('som do fim do descanso', () => {
  it('toca três bips', () => {
    const osciladores: Array<{ start: ReturnType<typeof vi.fn> }> = []
    class FalsoAudio {
      currentTime = 0
      destination = {}
      resume = vi.fn(async () => {})
      createGain() {
        const no = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (x: unknown) => x }
        return no
      }
      createOscillator() {
        const o = { type: '', frequency: { value: 0 }, connect: (x: unknown) => x, start: vi.fn(), stop: vi.fn() }
        osciladores.push(o)
        return o
      }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: FalsoAudio })
    try {
      tocarSom()
      expect(osciladores).toHaveLength(3)
      expect(osciladores.every((o) => o.start.mock.calls.length === 1)).toBe(true)
    } finally {
      Reflect.deleteProperty(window, 'AudioContext')
    }
  })
})
