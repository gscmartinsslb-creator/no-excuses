import { Heart, RefreshCw, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDados } from '../dados/contexto'
import { FRASES, type Frase } from '../data/frases'
import { dataIsoLisboa } from '../lib/datas'
import { fraseDoDia, outraFrase } from '../motivacao/fraseDoDia'
import { AmigosEDesafios } from './AmigosEDesafios'

type Favoritos =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; ids: readonly string[] }

function BotaoFavorito({
  guardada,
  disponivel,
  aoAlternar,
}: {
  guardada: boolean
  disponivel: boolean
  aoAlternar: () => void
}) {
  return (
    <button type="button" className="btn" aria-pressed={guardada} disabled={!disponivel} onClick={aoAlternar}>
      <Heart
        size={18}
        aria-hidden="true"
        fill={guardada ? 'var(--amber)' : 'none'}
        color={guardada ? 'var(--amber-deep)' : 'currentColor'}
      />
      {guardada ? 'Guardada' : 'Guardar'}
    </button>
  )
}

/** A frase do dia, outras frases à sorte e as frases favoritas (guardadas na conta). */
export function Motivacao({ hoje }: { hoje: Date }) {
  const dados = useDados()
  const dataIso = dataIsoLisboa(hoje)
  const doDia = fraseDoDia(dataIso, FRASES)
  const [atual, setAtual] = useState<Frase>(doDia)
  const [favoritos, setFavoritos] = useState<Favoritos>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  /** Frases com um pedido a decorrer: um segundo toque na mesma frase é ignorado até o primeiro acabar. */
  const emCurso = useRef(new Set<string>())
  const ativo = useRef(true)

  // Se o dia mudar com a app aberta (meia-noite em Lisboa), a frase do dia muda sozinha,
  // mas só se a pessoa não tiver escolhido outra frase entretanto.
  const [diaMostrado, setDiaMostrado] = useState(dataIso)
  if (diaMostrado !== dataIso) {
    setDiaMostrado(dataIso)
    setAtual(doDia)
  }

  useEffect(() => {
    ativo.current = true
    let cancelado = false
    setFavoritos({ tipo: 'a-carregar' })
    void dados.carregarFavoritos().then((r) => {
      if (cancelado) return
      setFavoritos(r.ok ? { tipo: 'pronto', ids: r.valor } : { tipo: 'erro', erro: r.erro })
    })
    return () => {
      cancelado = true
      ativo.current = false
    }
  }, [dados, tentativa])

  const idsFavoritos = favoritos.tipo === 'pronto' ? favoritos.ids : []

  const alternar = useCallback(
    async (id: string) => {
      if (emCurso.current.has(id)) return
      const antes = favoritos.tipo === 'pronto' ? favoritos.ids : null
      if (!antes) return
      const eraFavorita = antes.includes(id)
      emCurso.current.add(id)
      setErroAcao(null)
      // Mostra já a mudança; se o servidor recusar, repõe-se.
      setFavoritos((f) =>
        f.tipo === 'pronto' ? { tipo: 'pronto', ids: eraFavorita ? f.ids.filter((x) => x !== id) : [id, ...f.ids] } : f,
      )
      const r = await (eraFavorita ? dados.removerFavorito(id) : dados.guardarFavorito(id))
      emCurso.current.delete(id)
      if (!r.ok && ativo.current) {
        setErroAcao(r.erro)
        setFavoritos((f) =>
          f.tipo === 'pronto'
            ? { tipo: 'pronto', ids: eraFavorita ? (f.ids.includes(id) ? f.ids : [id, ...f.ids]) : f.ids.filter((x) => x !== id) }
            : f,
        )
      }
    },
    [dados, favoritos],
  )

  const guardadas = idsFavoritos
    .map((id) => FRASES.find((f) => f.id === id))
    .filter((f): f is Frase => f !== undefined)

  return (
    <>
      <header>
        <h1 className="page-title">Motivação</h1>
        <p className="page-lead">Uma frase curta para começares com força.</p>
      </header>

      <section className="card quote-card" aria-label="Frase">
        <p className="muted">{atual.id === doDia.id ? 'Frase do dia' : 'Outra frase'}</p>
        <p className="quote-text">“{atual.texto}”</p>
        <p className="quote-author">{atual.autor}</p>
        <div className="quote-actions">
          <button type="button" className="btn" onClick={() => setAtual(outraFrase(FRASES, atual.id))}>
            <RefreshCw size={18} aria-hidden="true" />
            Outra frase
          </button>
          <BotaoFavorito
            guardada={idsFavoritos.includes(atual.id)}
            disponivel={favoritos.tipo === 'pronto'}
            aoAlternar={() => void alternar(atual.id)}
          />
        </div>
        {erroAcao ? (
          <p className="alert alert--error" role="alert">
            {erroAcao}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="titulo-favoritos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="section-title" id="titulo-favoritos">
          Favoritas
        </h2>
        {favoritos.tipo === 'a-carregar' ? (
          <p className="muted" role="status">
            A carregar as tuas favoritas…
          </p>
        ) : null}
        {favoritos.tipo === 'erro' ? (
          <>
            <p className="alert alert--error" role="alert">
              {favoritos.erro}
            </p>
            <button type="button" className="btn" onClick={() => setTentativa((n) => n + 1)}>
              Tentar outra vez
            </button>
          </>
        ) : null}
        {favoritos.tipo === 'pronto' && guardadas.length === 0 ? (
          <p className="card empty">Ainda não guardaste nenhuma frase. Carrega em Guardar para a teres sempre à mão.</p>
        ) : null}
        {guardadas.length > 0 ? (
          <ul className="fav-list" aria-label="Frases favoritas">
            {guardadas.map((f) => (
              <li key={f.id} className="card fav-item">
                <p>“{f.texto}”</p>
                <p className="muted">{f.autor}</p>
                <button
                  type="button"
                  className="btn btn--ghost fav-remover"
                  aria-label={`Tirar das favoritas: ${f.texto}`}
                  onClick={() => void alternar(f.id)}
                >
                  <X size={16} aria-hidden="true" />
                  Tirar
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <AmigosEDesafios hoje={dataIso} />
    </>
  )
}
