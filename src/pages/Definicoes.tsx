import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/contexto'
import { useDados } from '../dados/contexto'
import { pushDoBrowser } from '../lembretes/push'
import { PreferenciasTreino } from '../treino/PreferenciasTreino'
import { reabrirVisita } from '../visita/estado'
import { MudarPlano } from '../plano/MudarPlano'
import { EnviarSugestao } from './EnviarSugestao'
import { Aparencia } from './Aparencia'
import { InstalarApp } from './InstalarApp'
import { Lembretes } from './Lembretes'
import { PausaDoStreak } from './PausaDoStreak'
import { PrivacidadeEDados } from './PrivacidadeEDados'

/** Tudo o que é configuração, num ecrã à parte (abre-se pelo ⚙ do cabeçalho). Conquistas fica só com conquistas. */
export function Definicoes() {
  const { estado, sair } = useAuth()
  const dados = useDados()
  const navegar = useNavigate()
  const localizacao = useLocation()
  const identificacao = estado.tipo === 'autenticado' ? (estado.nome ?? estado.email) : null

  /** Volta ao ecrã de onde a pessoa veio (as Definições abrem-se de qualquer ecrã); se não há, vai ao início. */
  function voltar() {
    // `key` é 'default' na primeira entrada da sessão: não há ecrã anterior.
    if (localizacao.key !== 'default') navegar(-1)
    else navegar('/', { replace: true })
  }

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
        <button type="button" className="voltar" onClick={voltar}>
          <ArrowLeft size={16} aria-hidden="true" /> Voltar
        </button>
        <h1 className="page-title">Definições</h1>
        <p className="page-lead">O aspeto da app, os lembretes, a tua privacidade e a tua conta.</p>
      </header>

      <EnviarSugestao />

      <MudarPlano />

      <Aparencia />

      <PreferenciasTreino />

      <Lembretes />

      <PausaDoStreak />

      <InstalarApp />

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
