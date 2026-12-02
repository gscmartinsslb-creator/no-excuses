import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/* O boneco de um exercício aparece no Treino para os da biblioteca, e não para os que a pessoa criou. */

const base = (): BaseFalsa => ({
  plano: {
    diasPorSemana: 2,
    proprios: { 'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false } },
    dias: [
      {
        id: 'dia-terca',
        posicao: 1,
        diaSemana: 2,
        nome: 'Empurrar',
        foco: 'Peito, ombros e tríceps',
        exercicios: [
          { exercicioKey: 'supino-plano', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 },
          { id: 'pe-1', exercicioKey: 'u:abc', series: 2, repsMin: 8, repsMax: 12, descansoSeg: 60 },
        ],
      },
      {
        id: 'dia-quinta',
        posicao: 2,
        diaSemana: 4,
        nome: 'Puxar',
        foco: 'Costas',
        exercicios: [{ exercicioKey: 'remada-barra', series: 2, repsMin: 6, repsMax: 8, descansoSeg: 90 }],
      },
    ],
  },
})

function abrir(b: BaseFalsa) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const { container } = render(
    <AuthContext.Provider value={authFalso()}>
      <DadosContext.Provider value={dadosFalsos({}, b)}>
        <MemoryRouter initialEntries={['/treino']}>
          <ComPerfil />
        </MemoryRouter>
      </DadosContext.Provider>
    </AuthContext.Provider>,
  )
  return { user, container }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-01T12:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('boneco no ecrã Treino', () => {
  it('um exercício da biblioteca mostra o boneco e um exercício próprio não', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    abrir(base())
    // O primeiro exercício (supino) vem aberto.
    expect(
      await screen.findByRole('img', { name: 'Ilustração animada do exercício: Supino plano com barra' }),
    ).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    await screen.findByLabelText('Repetições, série 1')
    expect(screen.queryByRole('img', { name: /Remada no TRX/ })).toBeNull()
  })
})
