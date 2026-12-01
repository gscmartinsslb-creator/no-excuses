import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'
import { AuthContext } from './auth/contexto'
import { PlanoContext } from './plano/contexto'
import { authFalso } from './test/authFalso'
import { PLANO_DE_TESTE } from './test/planoDeTeste'

const TERCA = new Date('2026-12-01T12:00:00Z')
const QUARTA = new Date('2026-12-02T12:00:00Z')

let authAtual = authFalso()

function abrir(rota: string, hoje: Date = TERCA) {
  authAtual = authFalso()
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={authAtual}>
      <PlanoContext.Provider value={PLANO_DE_TESTE}>
        <MemoryRouter initialEntries={[rota]}>
          <App hoje={hoje} />
        </MemoryRouter>
      </PlanoContext.Provider>
    </AuthContext.Provider>,
  )
  return user
}

describe('navegação', () => {
  it('mostra as 4 abas e muda de ecrã', async () => {
    const user = abrir('/')
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(nav).getAllByRole('link')).toHaveLength(4)
    expect(screen.getByRole('heading', { level: 1, name: 'Terça-feira' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Treino' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Treino de hoje' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Motivação' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Motivação' })).toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Conquistas' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Conquistas' })).toBeInTheDocument()
  })

  it('marca a aba ativa para leitores de ecrã', async () => {
    const user = abrir('/')
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(nav).getByRole('link', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(nav).getByRole('link', { name: 'Treino' }))
    expect(within(nav).getByRole('link', { name: 'Treino' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current')
  })

  it('endereços desconhecidos voltam ao ecrã Hoje', () => {
    abrir('/nao-existe')
    expect(screen.getByRole('heading', { level: 1, name: 'Terça-feira' })).toBeInTheDocument()
  })
})

describe('ecrã Hoje', () => {
  it('mostra o treino de terça', () => {
    abrir('/')
    expect(screen.getByText('Peito, ombros e tríceps')).toBeInTheDocument()
    expect(screen.getByText('Supino plano com barra')).toBeInTheDocument()
  })

  it('o botão regista o treino e atualiza streak, meta e XP', async () => {
    const user = abrir('/')
    expect(screen.getAllByText(/3 treinos seguidos/)).toHaveLength(2) // cabeçalho + chips
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '1')

    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))

    expect(screen.getByRole('status')).toHaveTextContent('Treino registado')
    expect(screen.queryByRole('button', { name: 'Fui ao ginásio' })).not.toBeInTheDocument()
    expect(screen.getAllByText(/4 treinos seguidos/)).toHaveLength(2)
    expect(screen.getByRole('progressbar', { name: 'Meta da semana' })).toHaveAttribute('aria-valuenow', '2')
    expect(screen.getByText('90/200 XP')).toBeInTheDocument()
  })

  it('não deixa registar duas vezes e permite desfazer', async () => {
    const user = abrir('/')
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    // Depois de registar já não existe botão para carregar de novo.
    expect(screen.queryByRole('button', { name: 'Fui ao ginásio' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(screen.getByRole('button', { name: 'Fui ao ginásio' })).toBeInTheDocument()
    expect(screen.getAllByText(/3 treinos seguidos/)).toHaveLength(2)
  })

  it('num dia de descanso mostra a sugestão e explica que o treino conta na mesma', () => {
    abrir('/', QUARTA)
    expect(screen.getByRole('heading', { level: 1, name: 'Quarta-feira' })).toBeInTheDocument()
    expect(screen.getByText(/caminhada de 30 minutos/)).toBeInTheDocument()
    expect(screen.getByText(/Próximo treino: Quinta-feira · Costas, bíceps e abdominais/)).toBeInTheDocument()
    expect(screen.getByText(/Conta na mesma para a meta desta semana/)).toBeInTheDocument()
  })
})

describe('ecrã Treino', () => {
  it('mostra o primeiro exercício aberto, com a última vez e as séries', () => {
    abrir('/treino')
    expect(screen.getByRole('button', { name: /Supino plano com barra/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Última vez: 60 kg × 8')).toBeInTheDocument()
    expect(screen.getAllByLabelText(/Carga em kg, série/)).toHaveLength(4)
    expect(screen.getByRole('img', { name: /de 50 kg para 60 kg/ })).toBeInTheDocument()
  })

  it('abre um exercício de cada vez', async () => {
    const user = abrir('/treino')
    const primeiro = screen.getByRole('button', { name: /Supino plano com barra/ })
    const segundo = screen.getByRole('button', { name: /Supino inclinado/ })

    await user.click(segundo)
    expect(segundo).toHaveAttribute('aria-expanded', 'true')
    expect(primeiro).toHaveAttribute('aria-expanded', 'false')

    await user.click(segundo)
    expect(segundo).toHaveAttribute('aria-expanded', 'false')
  })

  it('aceita carga e repetições', async () => {
    const user = abrir('/treino')
    const carga = screen.getByLabelText('Carga em kg, série 1')
    await user.type(carga, '62.5')
    expect(carga).toHaveValue(62.5)
  })

  it('num dia de descanso mostra o próximo treino', () => {
    abrir('/treino', QUARTA)
    expect(screen.getByRole('heading', { level: 1, name: 'Próximo treino: Quinta-feira' })).toBeInTheDocument()
    expect(screen.getByText('Costas, bíceps e abdominais')).toBeInTheDocument()
  })

  it('um exercício sem histórico diz que é a primeira vez e não mostra gráfico', async () => {
    const user = abrir('/treino', QUARTA)
    await user.click(screen.getByRole('button', { name: /Prancha/ }))
    expect(screen.getByText('Primeira vez neste exercício')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('ecrã Motivação', () => {
  it('mostra uma frase e permite pedir outra diferente', async () => {
    const user = abrir('/motivacao')
    const antes = document.querySelector('.quote-text')?.textContent
    expect(antes).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Outra frase' }))
    const depois = document.querySelector('.quote-text')?.textContent
    expect(depois).toBeTruthy()
    expect(depois).not.toBe(antes)
  })

  it('guarda e remove favoritos', async () => {
    const user = abrir('/motivacao')
    // Começa com 1 favorita de demonstração.
    const lista = screen.getByRole('list')
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1)

    const botao = screen.getByRole('button', { name: /Guardar|Guardada/ })
    const estavaGuardada = botao.getAttribute('aria-pressed') === 'true'
    await user.click(botao)
    expect(botao).toHaveAttribute('aria-pressed', String(!estavaGuardada))
    await user.click(botao)
    expect(botao).toHaveAttribute('aria-pressed', String(estavaGuardada))
  })
})

describe('ecrã Conquistas', () => {
  it('mostra o nível e as medalhas', () => {
    abrir('/conquistas')
    expect(screen.getByText('Disciplinado')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'XP para o próximo nível' })).toHaveAttribute('aria-valuenow', '40')
    expect(screen.getAllByText('Conquistada')).toHaveLength(3)
    expect(screen.getAllByText('Por conquistar')).toHaveLength(2)
  })

  it('mostra quem tem a sessão iniciada e permite terminá-la', async () => {
    const user = abrir('/conquistas')
    expect(screen.getByText('Sessão iniciada como Guilherme.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Terminar sessão' }))
    expect(authAtual.sair).toHaveBeenCalledTimes(1)
  })

  it('o XP ganho num treino reflete-se aqui', async () => {
    const user = abrir('/')
    await user.click(screen.getByRole('button', { name: 'Fui ao ginásio' }))
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    await user.click(within(nav).getByRole('link', { name: 'Conquistas' }))
    expect(screen.getByRole('progressbar', { name: 'XP para o próximo nível' })).toHaveAttribute('aria-valuenow', '90')
  })
})
