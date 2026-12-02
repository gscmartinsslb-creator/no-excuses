import { useRef, useState } from 'react'
import { Chip } from '../components/Chip'
import { nomeDoDia } from '../historico/calendario'
import { useProgresso } from '../progresso/contexto'
import { estadoDaPausa, SEMANAS_ENTRE_PAUSAS } from '../progresso/pausa'

/** Declarar a semana em curso como pausa: o streak fica congelado (nem sobe, nem cai). */
export function PausaDoStreak() {
  const { hoje, pausas, pausarSemana, cancelarPausa } = useProgresso()
  const estado = estadoDaPausa(pausas, hoje)
  const [aConfirmar, setAConfirmar] = useState(false)
  const [aGravar, setAGravar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const emCurso = useRef(false)

  async function executar(acao: () => Promise<{ ok: boolean; erro?: string }>) {
    if (emCurso.current) return
    emCurso.current = true
    setAGravar(true)
    setErro(null)
    const r = await acao()
    if (!r.ok) setErro(r.erro ?? 'Algo correu mal.')
    emCurso.current = false
    setAGravar(false)
    setAConfirmar(false)
  }

  return (
    <section aria-labelledby="titulo-pausa" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-pausa">
        Semana de pausa
      </h2>
      <div className="card pausa-card">
        <p>
          Doente, de viagem ou uma semana impossível? Podes pausar <strong>uma semana a cada {SEMANAS_ENTRE_PAUSAS} semanas</strong>.
          Durante a pausa o streak fica congelado: não sobe e não volta a zero. Os treinos que fizeres nessa semana não aumentam o
          streak nem contam para a meta, e a pausa não dá o bónus de XP da semana.
        </p>

        {estado.tipo === 'em-pausa' ? (
          <>
            <Chip tone="neutral">Esta semana está em pausa</Chip>
            <button type="button" className="btn" disabled={aGravar} onClick={() => void executar(cancelarPausa)}>
              Cancelar a pausa desta semana
            </button>
          </>
        ) : estado.tipo === 'indisponivel' ? (
          <p className="muted">
            Já usaste a pausa há pouco. Podes voltar a pausar a partir de {nomeDoDia(estado.podesEm)}.
          </p>
        ) : aConfirmar ? (
          <div className="remover-confirmacao">
            <p>Pausar esta semana? Só podes voltar a pausar daqui a {SEMANAS_ENTRE_PAUSAS} semanas (podes cancelar até ao fim desta semana).</p>
            <div className="form-acoes">
              <button type="button" className="btn" disabled={aGravar} onClick={() => setAConfirmar(false)}>
                Não pausar
              </button>
              <button type="button" className="btn btn--primary" disabled={aGravar} onClick={() => void executar(pausarSemana)}>
                {aGravar ? 'A pausar…' : 'Pausar esta semana'}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setAConfirmar(true)}>
            Pausar esta semana
          </button>
        )}

        {erro ? (
          <p className="alert alert--error" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
    </section>
  )
}
