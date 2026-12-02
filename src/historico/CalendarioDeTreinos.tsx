import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useProgresso } from '../progresso/contexto'
import { compararMeses, mesDaData, mudarMes, nomeDoDia, nomeDoMes, semanasDoMes } from './calendario'
import { DiaDoHistorico } from './DiaDoHistorico'

const CABECALHOS = [
  ['seg', 'segunda'],
  ['ter', 'terça'],
  ['qua', 'quarta'],
  ['qui', 'quinta'],
  ['sex', 'sexta'],
  ['sáb', 'sábado'],
  ['dom', 'domingo'],
] as const

/** Um mês de cada vez, com os dias treinados marcados. Tocar num dia mostra o que se fez. */
export function CalendarioDeTreinos() {
  const { hoje, treinos } = useProgresso()
  const mesDeHoje = useMemo(() => mesDaData(hoje), [hoje])
  const [mes, setMes] = useState(mesDeHoje)
  const [escolhido, setEscolhido] = useState<string | null>(null)

  const treinados = useMemo(() => new Set(treinos.map((t) => t.data)), [treinos])
  const semanas = useMemo(() => semanasDoMes(mes), [mes])
  const prefixo = `${String(mes.ano).padStart(4, '0')}-${String(mes.mes).padStart(2, '0')}`
  const treinosNoMes = treinos.filter((t) => t.data.startsWith(prefixo) && t.data <= hoje).length
  const nome = nomeDoMes(mes)
  const naoHaSeguinte = compararMeses(mes, mesDeHoje) >= 0

  return (
    <section aria-labelledby="titulo-calendario" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-calendario">
        Calendário de treinos
      </h2>
      <div className="card">
        <div className="calendario-topo">
          <button type="button" className="btn btn--icone" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <span className="calendario-mes" aria-live="polite">
            {nome}
          </span>
          <button
            type="button"
            className="btn btn--icone"
            aria-label="Mês seguinte"
            disabled={naoHaSeguinte}
            onClick={() => setMes(mudarMes(mes, 1))}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="muted">
          {treinosNoMes === 0 ? 'Nenhum treino neste mês.' : treinosNoMes === 1 ? '1 treino neste mês.' : `${treinosNoMes} treinos neste mês.`}
        </p>

        <div className="calendario" role="group" aria-label={`Dias de ${nome}`}>
          {CABECALHOS.map(([curto, longo]) => (
            <abbr key={curto} className="calendario-cabecalho" title={longo}>
              {curto}
            </abbr>
          ))}
          {semanas.flat().map((c) => {
            if (!c.doMes) return <span key={c.data} aria-hidden="true" />
            const futuro = c.data > hoje
            const treinado = treinados.has(c.data)
            const classes = [
              'calendario-dia',
              treinado ? 'calendario-dia--treino' : '',
              c.data === hoje ? 'calendario-dia--hoje' : '',
              escolhido === c.data ? 'calendario-dia--escolhido' : '',
            ]
              .filter(Boolean)
              .join(' ')
            return (
              <button
                key={c.data}
                type="button"
                className={classes}
                disabled={futuro}
                aria-pressed={escolhido === c.data}
                aria-label={`${nomeDoDia(c.data)}${treinado ? ', com treino' : ''}${c.data === hoje ? ', hoje' : ''}`}
                onClick={() => setEscolhido(escolhido === c.data ? null : c.data)}
              >
                {Number(c.data.slice(8, 10))}
              </button>
            )
          })}
        </div>
        <p className="muted">Os dias a azul têm treino. Toca num dia para ver as séries, escrever notas ou registar um dia que te esqueceste.</p>
      </div>

      {escolhido ? <DiaDoHistorico key={escolhido} data={escolhido} /> : null}
    </section>
  )
}
