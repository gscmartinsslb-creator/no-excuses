import { Dumbbell } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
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

/** Depois de reenviar, o Supabase só aceita outro pedido para o mesmo email ao fim de ~60 s. */
export const ESPERA_REENVIO_MS = 60_000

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
  // Email cuja confirmação se pode reenviar (depois de criar a conta, ou ao entrar sem a ter confirmado).
  const [reenviarPara, setReenviarPara] = useState<string | null>(null)
  const [reenvio, setReenvio] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [aReenviar, setAReenviar] = useState(false)
  const [emEspera, setEmEspera] = useState(false)
  const reenvioEmCurso = useRef(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current)
    },
    [],
  )

  function mudarModo(novo: Modo) {
    setModo(novo)
    setErros({})
    setErroGeral(null)
    setSucesso(null)
    setSenha('')
    setReenviarPara(null)
    setReenvio(null)
  }

  async function reenviar() {
    if (!reenviarPara || reenvioEmCurso.current || emEspera) return
    reenvioEmCurso.current = true
    setAReenviar(true)
    setReenvio(null)
    try {
      const resultado = await auth.reenviarConfirmacao(reenviarPara)
      if (!resultado.ok) {
        setReenvio({ tipo: 'erro', texto: resultado.erro })
        return
      }
      setReenvio({ tipo: 'ok', texto: resultado.mensagem ?? 'Enviámos outra vez o email.' })
      setEmEspera(true)
      temporizador.current = setTimeout(() => setEmEspera(false), ESPERA_REENVIO_MS)
    } finally {
      reenvioEmCurso.current = false
      setAReenviar(false)
    }
  }

  const blocoReenvio = reenviarPara ? (
    <div className="auth-form">
      <button type="button" className="btn" onClick={() => void reenviar()} disabled={aReenviar || emEspera}>
        {aReenviar ? 'A enviar…' : emEspera ? 'Podes pedir outra vez daqui a 1 minuto' : 'Reenviar o email de confirmação'}
      </button>
      {reenvio?.tipo === 'ok' ? (
        <p className="alert alert--success" role="status">
          {reenvio.texto}
        </p>
      ) : null}
      {reenvio?.tipo === 'erro' ? (
        <p className="alert alert--error" role="alert">
          {reenvio.texto}
        </p>
      ) : null}
    </div>
  ) : null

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
    setReenviarPara(null)
    setReenvio(null)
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
        if (resultado.porConfirmar) setReenviarPara(email.trim())
      } else if (resultado.mensagem) {
        setSucesso(resultado.mensagem)
        if (modo === 'criar') setReenviarPara(email.trim())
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
            {reenviarPara ? (
              <>
                <p className="muted">
                  Não chegou? Procura em Spam e em Promoções. Se o link já não funcionar, pede outro aqui em baixo.
                </p>
                {blocoReenvio}
                <p className="muted">
                  Enganaste-te no email? O convite já ficou gasto nesta conta: pede um código novo a quem te convidou.
                </p>
              </>
            ) : null}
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

            {modo === 'entrar' ? blocoReenvio : null}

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
