import { Award, Lock, Trophy } from 'lucide-react'
import { ProgressBar } from '../components/ProgressBar'
import { GraficoSemanas } from '../components/GraficoSemanas'
import { useAuth } from '../auth/contexto'
import { useDados } from '../dados/contexto'
import { pushDoBrowser } from '../lembretes/push'
import { nomeDoExercicio } from '../plano/formatar'
import { usePlano } from '../plano/contexto'
import type { Medalha } from '../progresso/medalhas'
import { useProgresso } from '../progresso/contexto'
import { CalendarioDeTreinos } from '../historico/CalendarioDeTreinos'
import { SeriesPorMusculo } from '../historico/SeriesPorMusculo'
import { PausaDoStreak } from './PausaDoStreak'
import { InstalarApp } from './InstalarApp'
import { Lembretes } from './Lembretes'
import { PreferenciasTreino } from '../treino/PreferenciasTreino'
import { Aparencia } from './Aparencia'
import { reabrirVisita } from '../visita/estado'
import { PrivacidadeEDados } from './PrivacidadeEDados'

/** Quantos recordes se mostram na lista (os mais recentes). */
const RECORDES_VISIVEIS = 5

function textoDoQueFalta(m: Medalha): string {
  const faltam = m.alvo - m.atual
  const plural = faltam !== 1
  const unidade =
    m.unidade === 'treinos' ? (plural ? 'treinos' : 'treino') : m.unidade === 'semanas' ? (plural ? 'semanas' : 'semana') : plural ? 'recordes' : 'recorde'
  return `${m.descricao} ${plural ? 'Faltam' : 'Falta'} ${faltam} ${unidade}.`
}

function ddmm(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function kg(valor: number): string {
  return `${String(Math.round(valor * 100) / 100).replace('.', ',')} kg`
}

export function Conquistas() {
  const { resumo } = useProgresso()
  const plano = usePlano()
  const { estado, sair } = useAuth()
  const { progresso, xp, medalhas, totalTreinos, recordes, semanas, semanaAtual } = resumo
  const { nivel, xpNoNivel, xpParaProximo } = progresso
  const identificacao = estado.tipo === 'autenticado' ? (estado.nome ?? estado.email) : null
  const conquistadas = medalhas.filter((m) => m.conquistada).length
  const dados = useDados()

  /** Ao terminar a sessão, este telemóvel deixa de receber os lembretes desta conta (num telemóvel partilhado, não chegavam à pessoa errada). */
  async function terminarSessao() {
    const limpeza = (async () => {
      const endpoint = pushDoBrowser.suportado() ? await pushDoBrowser.cancelar() : null
      if (endpoint) await dados.removerSubscricao(endpoint)
    })().catch(() => {
      // Se falhar, termina a sessão na mesma.
    })
    // Nunca deixa a pessoa presa: se a limpeza demorar, sai na mesma (ao fim de 3 s).
    await Promise.race([limpeza, new Promise((resolver) => setTimeout(resolver, 3000))])
    await sair()
  }
  return (
    <>
      <header>
        <h1 className="page-title">Conquistas</h1>
        <p className="page-lead">O teu nível, os teus recordes e as medalhas que já ganhaste.</p>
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

      <section aria-labelledby="titulo-semanas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-semanas">
          Treinos por semana
        </h2>
        <div className="card">
          <GraficoSemanas semanas={semanas} meta={semanaAtual.meta} />
        </div>
      </section>

      <CalendarioDeTreinos />

      <SeriesPorMusculo />

      {recordes !== null ? (
        <section aria-labelledby="titulo-recordes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="section-title" id="titulo-recordes">
            Recordes de carga
          </h2>
          {recordes.length === 0 ? (
            <p className="card empty">
              Ainda não bateste nenhum recorde. Quando levantares mais carga do que nunca num exercício, aparece aqui.
            </p>
          ) : (
            <ul className="fav-list" aria-label="Recordes mais recentes">
              {recordes.slice(0, RECORDES_VISIVEIS).map((r) => (
                <li key={`${r.exercicioKey}|${r.data}`} className="card recorde">
                  <Trophy size={20} aria-hidden="true" color="var(--amber-deep)" />
                  <span>
                    <span className="exercise-name">{nomeDoExercicio(r.exercicioKey, plano.proprios)}</span>
                    <br />
                    <span className="muted">
                      {kg(r.pesoKg)} × {r.reps} · antes {kg(r.anteriorKg)} · {ddmm(r.data)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {recordes.length > RECORDES_VISIVEIS ? (
            <p className="muted">
              A mostrar os {RECORDES_VISIVEIS} mais recentes, de {recordes.length} recordes.
            </p>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="titulo-medalhas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-medalhas">
          Medalhas
        </h2>
        <p className="muted">
          {conquistadas} de {medalhas.length} conquistadas
        </p>
        <ul className="badges">
          {medalhas.map((m) => (
            <li key={m.id} className={m.conquistada ? 'card badge' : 'card badge badge--locked'}>
              <span className="badge-icon" aria-hidden="true">
                {m.conquistada ? <Award size={20} /> : <Lock size={18} />}
              </span>
              <span className="badge-name">{m.nome}</span>
              <span className="muted">{m.conquistada ? 'Conquistada' : textoDoQueFalta(m)}</span>
            </li>
          ))}
        </ul>
      </section>

      <PausaDoStreak />

      <InstalarApp />

      <Lembretes />

      <Aparencia />

      <PreferenciasTreino />

      <PrivacidadeEDados />

      <section aria-labelledby="titulo-conta" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-conta">
          Conta
        </h2>
        <div className="card account-card">
          {identificacao ? <p>Sessão iniciada como {identificacao}.</p> : null}
          <button type="button" className="btn" onClick={reabrirVisita}>
            Ver a visita guiada
          </button>
          <button type="button" className="btn" onClick={() => void terminarSessao()}>
            Terminar sessão
          </button>
        </div>
      </section>
    </>
  )
}
