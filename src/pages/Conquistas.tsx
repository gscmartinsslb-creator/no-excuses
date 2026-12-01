import { Award, Lock } from 'lucide-react'
import { ProgressBar } from '../components/ProgressBar'
import { useAuth } from '../auth/contexto'
import { useProgresso } from '../progresso/contexto'

export function Conquistas() {
  const { resumo } = useProgresso()
  const { estado, sair } = useAuth()
  const { progresso, xp, medalhas, totalTreinos } = resumo
  const { nivel, xpNoNivel, xpParaProximo } = progresso
  const identificacao = estado.tipo === 'autenticado' ? (estado.nome ?? estado.email) : null

  return (
    <>
      <header>
        <h1 className="page-title">Conquistas</h1>
        <p className="page-lead">O teu nível e as medalhas que já ganhaste.</p>
      </header>

      <section className="card level-card" aria-label="Nível atual">
        <div>
          <p className="muted">Nível {nivel.numero}</p>
          <p className="level-name">{nivel.nome}</p>
        </div>
        {xpParaProximo === null ? (
          <p className="muted">{xp} XP no total. Chegaste ao nível máximo.</p>
        ) : (
          <ProgressBar
            label="XP para o próximo nível"
            valor={xpNoNivel}
            max={xpParaProximo}
            resumo={`${xpNoNivel} de ${xpParaProximo} XP`}
          />
        )}
        <p className="muted">
          {totalTreinos === 1 ? '1 treino registado' : `${totalTreinos} treinos registados`} · {xp} XP no total
        </p>
      </section>

      <section aria-labelledby="titulo-medalhas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-medalhas">
          Medalhas
        </h2>
        <ul className="badges">
          {medalhas.map((m) => (
            <li key={m.id} className={m.conquistada ? 'card badge' : 'card badge badge--locked'}>
              <span className="badge-icon" aria-hidden="true">
                {m.conquistada ? <Award size={20} /> : <Lock size={18} />}
              </span>
              <span className="badge-name">{m.nome}</span>
              <span className="muted">{m.conquistada ? 'Conquistada' : m.descricao}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-conta" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-conta">
          Conta
        </h2>
        <div className="card account-card">
          {identificacao ? <p>Sessão iniciada como {identificacao}.</p> : null}
          <button type="button" className="btn" onClick={() => void sair()}>
            Terminar sessão
          </button>
        </div>
      </section>
    </>
  )
}
