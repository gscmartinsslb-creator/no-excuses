import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authFalso } from '../test/authFalso'
import { AuthContext, type Auth, type ResultadoAuth } from './contexto'
import { EcraAuth } from './EcraAuth'

function abrir(parcial: Partial<Auth> = {}) {
  const auth = authFalso({ estado: { tipo: 'sem-sessao' }, ...parcial })
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <EcraAuth />
    </AuthContext.Provider>,
  )
  return { auth, user }
}

describe('Entrar', () => {
  it('mostra o ecrã de entrada por defeito', () => {
    abrir()
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.queryByLabelText('Código de convite')).not.toBeInTheDocument()
  })

  it('não envia nada se os campos estiverem vazios e explica porquê', async () => {
    const { auth, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    expect(auth.entrar).not.toHaveBeenCalled()
    expect(screen.getByText('Escreve o teu email.')).toBeInTheDocument()
    expect(screen.getByText('Escreve a tua palavra-passe.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('recusa um email mal escrito', async () => {
    const { auth, user } = abrir()
    await user.type(screen.getByLabelText('Email'), 'isto-nao-e-email')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    expect(auth.entrar).not.toHaveBeenCalled()
    expect(screen.getByText('Este email não parece válido.')).toBeInTheDocument()
  })

  it('envia o email e a palavra-passe quando tudo está certo', async () => {
    const { auth, user } = abrir()
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    expect(auth.entrar).toHaveBeenCalledTimes(1)
    expect(auth.entrar).toHaveBeenCalledWith('ana@exemplo.pt', 'segredo123')
  })

  it('mostra o erro do servidor num aviso', async () => {
    const { user } = abrir({
      entrar: async () => ({ ok: false, erro: 'Email ou palavra-passe incorretos.' }),
    })
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'errada123')
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou palavra-passe incorretos.')
  })

  it('bloqueia toques repetidos enquanto o pedido está a decorrer', async () => {
    let terminar: (r: ResultadoAuth) => void = () => {}
    let chamadas = 0
    const { user } = abrir({
      entrar: () => {
        chamadas += 1
        return new Promise<ResultadoAuth>((resolve) => {
          terminar = resolve
        })
      },
    })
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')

    const botao = screen.getByRole('button', { name: 'Entrar na conta' })
    await user.click(botao)
    expect(screen.getByRole('button', { name: 'A enviar…' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'A enviar…' }))
    expect(chamadas).toBe(1)

    terminar({ ok: false, erro: 'x' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar na conta' })).toBeEnabled()
  })
})

describe('toques no mesmo instante', () => {
  it('três toques simultâneos em "Entrar na conta" só enviam um pedido', async () => {
    let terminar: (r: ResultadoAuth) => void = () => {}
    const entrar = vi.fn<Auth['entrar']>(
      () =>
        new Promise<ResultadoAuth>((resolve) => {
          terminar = resolve
        }),
    )
    const { user } = abrir({ entrar })
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    const botao = screen.getByRole('button', { name: 'Entrar na conta' })
    await act(async () => {
      botao.click()
      botao.click()
      botao.click()
    })
    expect(entrar).toHaveBeenCalledTimes(1)
    await act(async () => terminar({ ok: false, erro: 'x' }))
  })
})

describe('Criar conta', () => {
  async function irParaCriar() {
    const resultado = abrir()
    await resultado.user.click(screen.getByRole('button', { name: 'Criar conta', pressed: false }))
    return resultado
  }

  it('mostra os campos extra e pede uma palavra-passe nova', async () => {
    await irParaCriar()
    expect(screen.getByRole('heading', { level: 1, name: 'Cria a tua conta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
    expect(screen.getByLabelText('Código de convite')).toBeInTheDocument()
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('valida tudo antes de enviar', async () => {
    const { auth, user } = await irParaCriar()
    await user.type(screen.getByLabelText('Palavra-passe'), 'curta')
    await user.click(screen.getByRole('button', { name: 'Criar a minha conta' }))
    expect(auth.registar).not.toHaveBeenCalled()
    expect(screen.getByText('Escreve o teu nome.')).toBeInTheDocument()
    expect(screen.getByText('Escreve o teu email.')).toBeInTheDocument()
    expect(screen.getByText('A palavra-passe precisa de pelo menos 8 caracteres.')).toBeInTheDocument()
    expect(screen.getByText('Escreve o código de convite.')).toBeInTheDocument()
  })

  it('envia os dados e pede para confirmar o email', async () => {
    const { auth, user } = await irParaCriar()
    await user.type(screen.getByLabelText('Nome'), 'Ana')
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Código de convite'), 'abc12345')
    await user.click(screen.getByRole('button', { name: 'Criar a minha conta' }))

    expect(auth.registar).toHaveBeenCalledWith({
      email: 'ana@exemplo.pt',
      senha: 'segredo123',
      nome: 'Ana',
      convite: 'abc12345',
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Verifica o teu email' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Enviámos um email.')

    await user.click(screen.getByRole('button', { name: 'Voltar a entrar' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
  })

  it('mostra o erro quando o convite é recusado', async () => {
    const { user } = abrir({
      registar: async () => ({ ok: false, erro: 'Convite inválido ou já usado. Confirma o código e tenta outra vez.' }),
    })
    await user.click(screen.getByRole('button', { name: 'Criar conta', pressed: false }))
    await user.type(screen.getByLabelText('Nome'), 'Ana')
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Código de convite'), 'errado123')
    await user.click(screen.getByRole('button', { name: 'Criar a minha conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Convite inválido')
  })

  it('não leva a palavra-passe escrita ao mudar de separador', async () => {
    const { user } = abrir()
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Criar conta', pressed: false }))
    expect(screen.getByLabelText('Palavra-passe')).toHaveValue('')
  })
})

describe('Reenviar o email de confirmação', () => {
  async function criarConta(parcial: Partial<Auth> = {}) {
    const resultado = abrir(parcial)
    const { user } = resultado
    await user.click(screen.getByRole('button', { name: 'Criar conta', pressed: false }))
    await user.type(screen.getByLabelText('Nome'), 'Ana')
    await user.type(screen.getByLabelText('Email'), ' ana@exemplo.pt ')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.type(screen.getByLabelText('Código de convite'), 'abc12345')
    await user.click(screen.getByRole('button', { name: 'Criar a minha conta' }))
    await screen.findByRole('heading', { level: 1, name: 'Verifica o teu email' })
    return resultado
  }

  it('depois de criar a conta, explica o spam e deixa reenviar para o mesmo email', async () => {
    const { auth, user } = await criarConta()
    expect(screen.getByText(/Procura em Spam e em Promoções/)).toBeInTheDocument()
    expect(screen.getByText(/pede um código novo a quem te convidou/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reenviar o email de confirmação' }))
    expect(auth.reenviarConfirmacao).toHaveBeenCalledWith('ana@exemplo.pt')
    expect(await screen.findByText('Enviámos outra vez o email.')).toBeInTheDocument()
  })

  it('depois de reenviar, espera um minuto antes de deixar pedir outra vez', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { auth, user } = await criarConta()
      await user.click(screen.getByRole('button', { name: 'Reenviar o email de confirmação' }))
      const espera = await screen.findByRole('button', { name: /daqui a 1 minuto/ })
      expect(espera).toBeDisabled()
      await user.click(espera)
      expect(auth.reenviarConfirmacao).toHaveBeenCalledTimes(1)

      await act(async () => {
        vi.advanceTimersByTime(60_000)
      })
      expect(screen.getByRole('button', { name: 'Reenviar o email de confirmação' })).toBeEnabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('mostra o erro se o reenvio falhar', async () => {
    const { user } = await criarConta({
      reenviarConfirmacao: async () => ({ ok: false, erro: 'Já foram enviados emails a mais.' }),
    })
    await user.click(screen.getByRole('button', { name: 'Reenviar o email de confirmação' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('emails a mais')
    expect(screen.getByRole('button', { name: 'Reenviar o email de confirmação' })).toBeEnabled()
  })

  it('não oferece reenviar depois de pedir a recuperação da palavra-passe', async () => {
    const { user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Esqueci-me da palavra-passe' }))
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    await screen.findByRole('status')
    expect(screen.queryByRole('button', { name: /Reenviar/ })).not.toBeInTheDocument()
  })

  it('ao entrar sem ter confirmado, oferece reenviar o email', async () => {
    const { auth, user } = abrir({
      entrar: async () => ({ ok: false, erro: 'Ainda não confirmaste o email.', porConfirmar: true }),
    })
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    await user.click(await screen.findByRole('button', { name: 'Reenviar o email de confirmação' }))
    expect(auth.reenviarConfirmacao).toHaveBeenCalledWith('ana@exemplo.pt')
    expect(await screen.findByRole('status')).toHaveTextContent('Enviámos outra vez o email.')
  })

  it('com a palavra-passe errada não oferece reenviar', async () => {
    const { user } = abrir({ entrar: async () => ({ ok: false, erro: 'Email ou palavra-passe incorretos.' }) })
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Palavra-passe'), 'errada123')
    await user.click(screen.getByRole('button', { name: 'Entrar na conta' }))
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: /Reenviar/ })).not.toBeInTheDocument()
  })
})

describe('Recuperar palavra-passe', () => {
  it('pede só o email e mostra a mensagem neutra', async () => {
    const { auth, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Esqueci-me da palavra-passe' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Recupera a palavra-passe' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Palavra-passe')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(auth.pedirRecuperacao).toHaveBeenCalledWith('ana@exemplo.pt')
    expect(await screen.findByRole('status')).toHaveTextContent('Se existir uma conta')
  })

  it('valida o email', async () => {
    const { auth, user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Esqueci-me da palavra-passe' }))
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(auth.pedirRecuperacao).not.toHaveBeenCalled()
    expect(screen.getByText('Escreve o teu email.')).toBeInTheDocument()
  })

  it('permite voltar atrás', async () => {
    const { user } = abrir()
    await user.click(screen.getByRole('button', { name: 'Esqueci-me da palavra-passe' }))
    await user.click(screen.getByRole('button', { name: 'Voltar a entrar' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeInTheDocument()
  })
})
