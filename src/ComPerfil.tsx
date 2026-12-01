import { useEffect, useState } from 'react'
import App from './App'
import { useAuth } from './auth/contexto'
import { useDados } from './dados/contexto'
import { Onboarding } from './onboarding/Onboarding'
import { PlanoContext } from './plano/contexto'
import type { Plano } from './plano/tipos'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'questionario'; inicio: string }
  | { tipo: 'pronto'; plano: Plano; inicio: string }

/**
 * Depois do login: vê se a pessoa já fez o questionário.
 * Se não, mostra-o; se sim, carrega o plano e abre a app.
 */
export function ComPerfil() {
  const dados = useDados()
  const { sair } = useAuth()
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    const definir = (novo: Estado) => {
      if (ativo) setEstado(novo)
    }

    async function carregar() {
      definir({ tipo: 'a-carregar' })
      const perfil = await dados.carregarPerfil()
      if (!perfil.ok) return definir({ tipo: 'erro', erro: perfil.erro })
      const inicio = perfil.valor.inicio
      if (!perfil.valor.onboardingConcluido) return definir({ tipo: 'questionario', inicio })

      const plano = await dados.carregarPlanoAtivo()
      if (!plano.ok) return definir({ tipo: 'erro', erro: plano.erro })
      // Questionário concluído mas sem plano (não devia acontecer): refaz-se o questionário.
      if (!plano.valor) return definir({ tipo: 'questionario', inicio })
      definir({ tipo: 'pronto', plano: plano.valor, inicio })
    }

    void carregar()
    return () => {
      ativo = false
    }
  }, [dados, tentativa])

  switch (estado.tipo) {
    case 'a-carregar':
      return (
        <div className="app splash" role="status">
          A carregar a tua conta…
        </div>
      )
    case 'erro':
      return (
        <div className="app">
          <main className="auth-main">
            <h1 className="page-title">Não foi possível abrir a tua conta</h1>
            <p className="alert alert--error" role="alert">
              {estado.erro}
            </p>
            <button type="button" className="cta" onClick={() => setTentativa((n) => n + 1)}>
              Tentar outra vez
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => void sair()}>
              Terminar sessão
            </button>
          </main>
        </div>
      )
    case 'questionario':
      return <Onboarding aoConcluir={(plano) => setEstado({ tipo: 'pronto', plano, inicio: estado.inicio })} />
    case 'pronto':
      return (
        <PlanoContext.Provider value={estado.plano}>
          <App inicio={estado.inicio} />
        </PlanoContext.Provider>
      )
  }
}
