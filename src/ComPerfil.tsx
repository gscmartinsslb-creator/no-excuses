import { useCallback, useEffect, useMemo, useState } from 'react'
import App from './App'
import { useAuth } from './auth/contexto'
import { useDados } from './dados/contexto'
import { Onboarding } from './onboarding/Onboarding'
import type { Rascunho } from './onboarding/rascunho'
import { rascunhoDasRespostas } from './onboarding/rascunhoAtual'
import { PlanoAcoesContext, PlanoContext, type PlanoAcoes } from './plano/contexto'
import type { Plano } from './plano/tipos'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'questionario'; inicio: string }
  | { tipo: 'pronto'; plano: Plano; inicio: string }
  /** «Mudar o meu plano»: o questionário com as respostas atuais; cancelar volta ao plano que já existia. */
  | { tipo: 'mudar-plano'; plano: Plano; inicio: string; inicial: Rascunho }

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

  /** Volta a ler o plano à base de dados (sem fechar a app) para mostrar o que acabou de mudar. */
  const atualizarPlano = useCallback(async () => {
    const r = await dados.carregarPlanoAtivo()
    if (r.ok && r.valor) {
      const novo = r.valor
      setEstado((e) => (e.tipo === 'pronto' ? { ...e, plano: novo } : e))
    }
    return r
  }, [dados])

  /** Depois de gravar uma mudança: volta a ler o plano para o ecrã mostrar o que ficou. */
  const depoisDeMudar = useCallback(
    async (mensagem: string) => {
      const atualizado = await atualizarPlano()
      return atualizado.ok
        ? ({ ok: true, valor: null } as const)
        : ({ ok: false, erro: `${mensagem}, mas não foi possível atualizar o ecrã. Recarrega a página.` } as const)
    },
    [atualizarPlano],
  )

  const acoes = useMemo<PlanoAcoes>(
    () => ({
      async adicionarExercicioProprio(diaId, exercicio) {
        const guardado = await dados.adicionarExercicioProprio(diaId, exercicio)
        if (!guardado.ok) return guardado
        const atualizado = await atualizarPlano()
        return atualizado.ok
          ? { ok: true, valor: null }
          : { ok: false, erro: 'O exercício ficou guardado, mas não foi possível atualizar o ecrã. Recarrega a página.' }
      },
      async adicionarExercicioDaBiblioteca(diaId, exercicioKey, parametros) {
        const guardado = await dados.adicionarExercicioDaBiblioteca(diaId, exercicioKey, parametros)
        if (!guardado.ok) return guardado
        const atualizado = await atualizarPlano()
        return atualizado.ok
          ? { ok: true, valor: null }
          : { ok: false, erro: 'O exercício ficou guardado, mas não foi possível atualizar o ecrã. Recarrega a página.' }
      },
      async atualizarExercicioDoPlano(id, parametros) {
        const r = await dados.atualizarExercicioDoPlano(id, parametros)
        if (!r.ok) return { ok: false, erro: r.erro }
        return depoisDeMudar('A alteração ficou guardada')
      },
      async trocarExercicioDoPlano(id, novaChave, parametros) {
        const r = await dados.trocarExercicioDoPlano(id, novaChave, parametros)
        if (!r.ok) return r
        return depoisDeMudar('A troca ficou guardada')
      },
      async reordenarExerciciosDoDia(diaId, ids) {
        const r = await dados.reordenarExerciciosDoDia(diaId, ids)
        if (!r.ok) return r
        return depoisDeMudar('A nova ordem ficou guardada')
      },
      async mudarPlano() {
        const respostas = await dados.carregarRespostas()
        if (!respostas.ok) return { ok: false, erro: respostas.erro }
        setEstado((e) => {
          if (e.tipo !== 'pronto') return e
          const dias = e.plano.dias.map((d) => d.diaSemana)
          const inicial = respostas.valor ? rascunhoDasRespostas(respostas.valor, dias) : undefined
          return inicial ? { tipo: 'mudar-plano', plano: e.plano, inicio: e.inicio, inicial } : e
        })
        return respostas.valor ? { ok: true, valor: null } : { ok: false, erro: 'Não encontrei as tuas respostas ao questionário.' }
      },
      async removerExercicioDoPlano(exercicioDoPlanoId) {
        const removido = await dados.removerExercicioDoPlano(exercicioDoPlanoId)
        if (!removido.ok) return { ok: false, erro: removido.erro }
        const atualizado = await atualizarPlano()
        return atualizado.ok
          ? { ok: true, valor: null }
          : { ok: false, erro: 'O exercício foi removido, mas não foi possível atualizar o ecrã. Recarrega a página.' }
      },
    }),
    [dados, atualizarPlano, depoisDeMudar],
  )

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
      // Depois de guardar, volta-se a ler o plano à base de dados: assim já traz os identificadores
      // de cada dia e exercício (necessários, por exemplo, para juntar exercícios próprios).
      return <Onboarding aoConcluir={() => setTentativa((n) => n + 1)} />
    case 'mudar-plano':
      return (
        <Onboarding
          inicial={estado.inicial}
          aoConcluir={() => setTentativa((n) => n + 1)}
          aoCancelar={() => setEstado({ tipo: 'pronto', plano: estado.plano, inicio: estado.inicio })}
        />
      )
    case 'pronto':
      return (
        <PlanoContext.Provider value={estado.plano}>
          <PlanoAcoesContext.Provider value={acoes}>
            <App inicio={estado.inicio} />
          </PlanoAcoesContext.Provider>
        </PlanoContext.Provider>
      )
  }
}
