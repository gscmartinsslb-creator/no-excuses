import { Dumbbell } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Campo } from './Campo'
import { useAuth } from './contexto'
import { ERRO_SENHA_EXPOSTA } from './senhaExposta'
import { verificarSenha } from './verificarSenha'
import { validarConfirmacao, validarSenha } from './validacao'

/** Ecrã mostrado depois de abrires o link de recuperação enviado por email. */
export function NovaSenha() {
  const auth = useAuth()
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erros, setErros] = useState<{ senha?: string; confirmacao?: string }>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const emCurso = useRef(false) // marca imediata contra toques muito rápidos

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (emCurso.current) return

    const novos: { senha?: string; confirmacao?: string } = {}
    const eSenha = validarSenha(senha)
    if (eSenha) novos.senha = eSenha
    const eConf = validarConfirmacao(senha, confirmacao)
    if (eConf) novos.confirmacao = eConf
    setErros(novos)
    setErroGeral(null)
    if (Object.keys(novos).length > 0) return

    emCurso.current = true
    setAEnviar(true)
    try {
      if (await verificarSenha(senha)) {
        setErros({ senha: ERRO_SENHA_EXPOSTA })
        return
      }
      const resultado = await auth.definirNovaSenha(senha)
      if (!resultado.ok) setErroGeral(resultado.erro)
    } finally {
      emCurso.current = false
      setAEnviar(false)
    }
  }

  return (
    <div className="app">
      <main className="auth-main">
        <span className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            <Dumbbell size={16} strokeWidth={2.5} />
          </span>
          No Excuses
        </span>

        <header>
          <h1 className="page-title">Nova palavra-passe</h1>
          <p className="page-lead">Escolhe uma palavra-passe nova para a tua conta.</p>
        </header>

        <form className="auth-form" onSubmit={submeter} noValidate>
          <Campo
            id="nova-senha"
            etiqueta="Nova palavra-passe"
            type="password"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            erro={erros.senha}
            ajuda="Pelo menos 8 caracteres."
          />
          <Campo
            id="confirmar-senha"
            etiqueta="Repete a palavra-passe"
            type="password"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            erro={erros.confirmacao}
          />
          {erroGeral ? (
            <p className="alert alert--error" role="alert">
              {erroGeral}
            </p>
          ) : null}
          <button type="submit" className="cta" disabled={aEnviar}>
            {aEnviar ? 'A guardar…' : 'Guardar palavra-passe'}
          </button>
        </form>
      </main>
    </div>
  )
}
