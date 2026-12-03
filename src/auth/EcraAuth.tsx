import { Dumbbell } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { PoliticaDePrivacidade } from '../privacidade/PoliticaDePrivacidade'
import { Campo } from './Campo'
import { useAuth } from './contexto'
import { ERRO_SENHA_EXPOSTA } from './senhaExposta'
import { verificarSenha } from './verificarSenha'
import {
  validarConvite,
  validarEmail,
  validarNome,
  validarSenha,
  validarSenhaDeEntrada,
} from './validacao'

type Modo = 'entrar' | 'criar' | 'recuperar'
type Erros = Partial<Record<'email' | 'senha' | 'nome' | 'convite', string>>

const TITULOS: Readonly<Record<Modo, { titulo: string; texto: string }>> = {
  entrar: { titulo: 'Entra na tua conta', texto: 'Continua de onde ficaste.' },
  criar: { titulo: 'Cria a tua conta', texto: 'Precisas de um código de convite.' },
  recuperar: { titulo: 'Recupera a palavra-passe', texto: 'Enviamos-te um link por email.' },
}

export function EcraAuth({ modoInicial = 'entrar' }: { modoInicial?: 'entrar' | 'criar' } = {}) {
  const auth = useAuth()
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [convite, setConvite] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  // Marca imediata contra toques muito rápidos (o estado só atualiza entre eventos).
  const emCurso = useRef(false)

  function mudarModo(novo: Modo) {
    setModo(novo)
    setErros({})
    setErroGeral(null)
    setSucesso(null)
    setSenha('')
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (emCurso.current) return

    const novos: Erros = {}
    const erroEmail = validarEmail(email)
    if (erroEmail) novos.email = erroEmail
    if (modo === 'entrar') {
      const e = validarSenhaDeEntrada(senha)
      if (e) novos.senha = e
    }
    if (modo === 'criar') {
      const eNome = validarNome(nome)
      if (eNome) novos.nome = eNome
      const eSenha = validarSenha(senha)
      if (eSenha) novos.senha = eSenha
      const eConvite = validarConvite(convite)
      if (eConvite) novos.convite = eConvite
    }
    setErros(novos)
    setErroGeral(null)
    if (Object.keys(novos).length > 0) return

    emCurso.current = true
    setAEnviar(true)
    try {
      if (modo === 'criar' && (await verificarSenha(senha))) {
        setErros({ senha: ERRO_SENHA_EXPOSTA })
        return
      }
      const resultado =
        modo === 'entrar'
          ? await auth.entrar(email, senha)
          : modo === 'criar'
            ? await auth.registar({ email, senha, nome, convite })
            : await auth.pedirRecuperacao(email)

      if (!resultado.ok) {
        setErroGeral(resultado.erro)
      } else if (resultado.mensagem) {
        setSucesso(resultado.mensagem)
      }
    } finally {
      emCurso.current = false
      setAEnviar(false)
    }
  }

  const { titulo, texto } = TITULOS[modo]

  return (
    <div className="app">
      <main className="auth-main">
        <span className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            <Dumbbell size={16} strokeWidth={2.5} />
          </span>
          No Excuses
        </span>

        {sucesso ? (
          <section className="auth-form" aria-live="polite">
            <h1 className="page-title">Verifica o teu email</h1>
            <p className="alert alert--success" role="status">
              {sucesso}
            </p>
            <button type="button" className="btn" onClick={() => mudarModo('entrar')}>
              Voltar a entrar
            </button>
          </section>
        ) : (
          <>
            <header>
              <h1 className="page-title">{titulo}</h1>
              <p className="page-lead">{texto}</p>
            </header>

            {modo !== 'recuperar' ? (
              <div className="segmented" role="group" aria-label="Escolhe uma opção">
                <button type="button" aria-pressed={modo === 'entrar'} onClick={() => mudarModo('entrar')}>
                  Entrar
                </button>
                <button type="button" aria-pressed={modo === 'criar'} onClick={() => mudarModo('criar')}>
                  Criar conta
                </button>
              </div>
            ) : null}

            <form className="auth-form" onSubmit={submeter} noValidate>
              {modo === 'criar' ? (
                <Campo
                  id="nome"
                  etiqueta="Nome"
                  type="text"
                  autoComplete="given-name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  erro={erros.nome}
                />
              ) : null}

              <Campo
                id="email"
                etiqueta="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                erro={erros.email}
              />

              {modo !== 'recuperar' ? (
                <Campo
                  id="senha"
                  etiqueta="Palavra-passe"
                  type="password"
                  autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  erro={erros.senha}
                  {...(modo === 'criar' ? { ajuda: 'Pelo menos 8 caracteres.' } : {})}
                />
              ) : null}

              {modo === 'criar' ? (
                <Campo
                  id="convite"
                  etiqueta="Código de convite"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={convite}
                  onChange={(e) => setConvite(e.target.value)}
                  erro={erros.convite}
                  ajuda="O código que recebeste de quem te convidou."
                />
              ) : null}

              {erroGeral ? (
                <p className="alert alert--error" role="alert">
                  {erroGeral}
                </p>
              ) : null}

              <button type="submit" className="cta" disabled={aEnviar}>
                {aEnviar
                  ? 'A enviar…'
                  : modo === 'entrar'
                    ? 'Entrar na conta'
                    : modo === 'criar'
                      ? 'Criar a minha conta'
                      : 'Enviar link'}
              </button>
            </form>

            {modo === 'entrar' ? (
              <button type="button" className="btn btn--ghost" onClick={() => mudarModo('recuperar')}>
                Esqueci-me da palavra-passe
              </button>
            ) : null}
            {modo === 'recuperar' ? (
              <button type="button" className="btn btn--ghost" onClick={() => mudarModo('entrar')}>
                Voltar a entrar
              </button>
            ) : null}

            {modo === 'criar' ? <p className="muted">Ao criares a conta, aceitas a política de privacidade que está aqui em baixo.</p> : null}
            <details>
              <summary>Política de privacidade</summary>
              <PoliticaDePrivacidade />
            </details>
          </>
        )}
      </main>
    </div>
  )
}
