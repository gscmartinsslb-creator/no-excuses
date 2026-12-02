import { useCallback, useEffect, useRef, useState } from 'react'
import { avisoDeTeste } from '../bemestar/logica'
import type { Acesso } from '../bemestar/tipos'
import { useDados } from '../dados/contexto'
import { dataIsoLisboa } from '../lib/datas'
import { BemEstarCorpo } from './BemEstarCorpo'
import { BemEstarDiario } from './BemEstarDiario'
import { BemEstarPadroes } from './BemEstarPadroes'
import { BemEstarSono } from './BemEstarSono'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; acesso: Acesso }

const ABAS = [
  { id: 'sono', nome: 'Sono' },
  { id: 'corpo', nome: 'Corpo' },
  { id: 'diario', nome: 'Diário' },
  { id: 'padroes', nome: 'Padrões' },
] as const

type IdAba = (typeof ABAS)[number]['id']

/** Sono, corpo e diário: abas que fazem parte do plano pago no futuro (por agora, teste grátis de 7 dias e acesso livre). */
export function BemEstar({ hoje }: { hoje: Date }) {
  const dados = useDados()
  const dia = dataIsoLisboa(hoje)
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [aba, setAba] = useState<IdAba>('sono')
  const [erroConsentimento, setErroConsentimento] = useState<string | null>(null)
  const [aConsentir, setAConsentir] = useState(false)
  const emCurso = useRef(false)

  const carregar = useCallback(() => setTentativa((n) => n + 1), [])

  useEffect(() => {
    let cancelado = false
    void dados.carregarAcesso().then((r) => {
      if (cancelado) return
      setEstado(r.ok ? { tipo: 'pronto', acesso: r.valor } : { tipo: 'erro', erro: r.erro })
    })
    return () => {
      cancelado = true
    }
  }, [dados, tentativa])

  async function consentir() {
    if (emCurso.current) return
    emCurso.current = true
    setAConsentir(true)
    setErroConsentimento(null)
    try {
      const r = await dados.darConsentimentoBemEstar()
      if (!r.ok) return setErroConsentimento(r.erro)
      carregar()
    } finally {
      emCurso.current = false
      setAConsentir(false)
    }
  }

  if (estado.tipo === 'a-carregar') return <p className="muted" role="status">A carregar…</p>
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="alert alert--error" role="alert">{estado.erro}</p>
        <button type="button" className="btn" onClick={carregar}>Tentar outra vez</button>
      </>
    )
  }

  const { acesso } = estado
  const aviso = avisoDeTeste(acesso, hoje)

  return (
    <>
      <header>
        <h1 className="page-title">Bem-estar</h1>
        <p className="page-lead">Sono, peso e diário: o que acontece fora do ginásio também conta.</p>
      </header>

      <p className={`aviso-teste aviso-teste--${aviso.estado}`} role="status">{aviso.texto}</p>

      {!acesso.consentimento ? (
        <section className="card card--padded" aria-labelledby="consentimento-titulo">
          <h2 className="section-title" id="consentimento-titulo">Antes de começares</h2>
          <p>
            Vamos guardar dados sobre a tua saúde: horas de sono, peso e medidas, energia e humor. São dados sensíveis,
            por isso precisamos do teu consentimento.
          </p>
          <ul>
            <li>Ficam só na tua conta e nunca são partilhados.</li>
            <li>Podes apagar cada registo quando quiseres.</li>
            <li>Podes retirar o consentimento em Conquistas, Privacidade e dados. Isso apaga tudo o que guardaste aqui.</li>
          </ul>
          {erroConsentimento ? <p className="alert alert--error" role="alert">{erroConsentimento}</p> : null}
          <button type="button" className="btn btn--primary" onClick={() => void consentir()} disabled={aConsentir}>
            {aConsentir ? 'A guardar…' : 'Aceito guardar estes dados'}
          </button>
        </section>
      ) : (
        <>
          <div className="segmented segmented--4" role="group" aria-label="Escolhe o registo">
            {ABAS.map(({ id, nome }) => (
              <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)}>
                {nome}
              </button>
            ))}
          </div>
          {aviso.estado === 'bloqueado' ? (
            <p className="muted">Por agora só consegues ver e apagar o que já registaste.</p>
          ) : null}
          {aba === 'sono' ? <BemEstarSono hoje={dia} podeEscrever={acesso.temAcesso} /> : null}
          {aba === 'corpo' ? <BemEstarCorpo hoje={dia} podeEscrever={acesso.temAcesso} /> : null}
          {aba === 'diario' ? <BemEstarDiario hoje={dia} podeEscrever={acesso.temAcesso} /> : null}
          {aba === 'padroes' ? <BemEstarPadroes /> : null}
        </>
      )}
    </>
  )
}
