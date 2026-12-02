import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from './auth/contexto'
import { ComPerfil } from './ComPerfil'
import { DadosContext } from './dados/contexto'
import { authFalso } from './test/authFalso'
import { dadosFalsos, type BaseFalsa } from './test/dadosFalsos'

/* O vídeo de um exercício aparece no Treino só quando existe, e só carrega ao tocar. */

const base = (videoUrl: string | null): BaseFalsa => ({
  plano: {
    diasPorSemana: 2,
    proprios: { 'u:abc': { nome: 'Remada no TRX', grupo: 'costas', tempo: false, videoUrl } },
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

describe('vídeo no ecrã Treino', () => {
  it('um exercício próprio com link mostra "Ver vídeo" e só carrega o YouTube ao tocar', async () => {
    const { user, container } = abrir(base('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'))
    await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    expect(container.querySelector('iframe')).toBeNull()

    await user.click(await screen.findByRole('button', { name: 'Ver vídeo' }))
    expect(screen.getByTitle('Vídeo: Remada no TRX')).toHaveAttribute(
      'src',
      expect.stringContaining('youtube-nocookie.com/embed/dQw4w9WgXcQ'),
    )
  })

  it('um exercício sem vídeo não mostra o botão', async () => {
    abrir(base(null))
    await user_abrirExercicio()
    expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull()
  })

  it('fechar e abrir o exercício volta a esconder o vídeo', async () => {
    const { user, container } = abrir(base('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'))
    const cabecalho = await screen.findByRole('button', { name: /Remada no TRX/ })
    await user.click(cabecalho)
    await user.click(await screen.findByRole('button', { name: 'Ver vídeo' }))
    expect(container.querySelector('iframe')).not.toBeNull()

    await user.click(cabecalho) // fecha
    await user.click(cabecalho) // abre
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeInTheDocument()
  })
})

async function user_abrirExercicio() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
  await screen.findByLabelText('Repetições, série 1')
}

describe('boneco no ecrã Treino', () => {
  it('um exercício da biblioteca mostra o boneco e um exercício próprio não', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    abrir(base(null))
    // O primeiro exercício (supino) vem aberto.
    expect(
      await screen.findByRole('img', { name: 'Ilustração animada do exercício: Supino plano com barra' }),
    ).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: /Remada no TRX/ }))
    await screen.findByLabelText('Repetições, série 1')
    expect(screen.queryByRole('img', { name: /Remada no TRX/ })).toBeNull()
  })
})
