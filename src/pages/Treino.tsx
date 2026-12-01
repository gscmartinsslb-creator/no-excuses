import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { ProgressChart } from '../components/ProgressChart'
import { EVOLUCAO, ULTIMA_VEZ } from '../data/demo'
import { PLANO, temTreino, type Exercicio } from '../data/plano'
import { chaveDia, nomeCompleto, proximoDia } from '../lib/dias'

type Serie = { kg: string; reps: string }

function ExercicioCartao({
  exercicio,
  aberto,
  aoAlternar,
}: {
  exercicio: Exercicio
  aberto: boolean
  aoAlternar: () => void
}) {
  const [series, setSeries] = useState<Serie[]>(() =>
    Array.from({ length: exercicio.series }, () => ({ kg: '', reps: '' })),
  )
  const ultima = ULTIMA_VEZ[exercicio.id]
  const evolucao = EVOLUCAO[exercicio.id]
  const idCorpo = `corpo-${exercicio.id}`

  function atualizar(indice: number, campo: keyof Serie, valor: string) {
    setSeries((atuais) => atuais.map((s, i) => (i === indice ? { ...s, [campo]: valor } : s)))
  }

  return (
    <li className="card exercise">
      <button
        type="button"
        className="exercise-head"
        aria-expanded={aberto}
        aria-controls={idCorpo}
        onClick={aoAlternar}
      >
        <span>
          <span className="exercise-name">{exercicio.nome}</span>
          <br />
          <span className="muted">
            {exercicio.series} × {exercicio.reps}
          </span>
        </span>
        {aberto ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
      </button>

      {aberto ? (
        <div className="exercise-body" id={idCorpo}>
          <span className="last-time">
            {ultima ? `Última vez: ${ultima.kg} kg × ${ultima.reps}` : 'Primeira vez neste exercício'}
          </span>

          <div className="sets">
            <span className="sets-head">Série</span>
            <span className="sets-head">Carga (kg)</span>
            <span className="sets-head">Repetições</span>
            {series.map((serie, i) => (
              <SerieLinha
                key={i}
                numero={i + 1}
                serie={serie}
                sugestaoKg={ultima?.kg}
                aoMudar={(campo, valor) => atualizar(i, campo, valor)}
              />
            ))}
          </div>

          {evolucao && evolucao.length >= 2 ? (
            <ProgressChart
              pontos={evolucao}
              descricao={`Carga: de ${evolucao[0]} kg para ${evolucao[evolucao.length - 1]} kg em ${evolucao.length} semanas`}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function SerieLinha({
  numero,
  serie,
  sugestaoKg,
  aoMudar,
}: {
  numero: number
  serie: Serie
  sugestaoKg: number | undefined
  aoMudar: (campo: keyof Serie, valor: string) => void
}) {
  return (
    <>
      <span className="set-n">{numero}</span>
      <input
        className="field"
        type="number"
        inputMode="decimal"
        min={0}
        step={0.5}
        placeholder={sugestaoKg !== undefined ? String(sugestaoKg) : '0'}
        aria-label={`Carga em kg, série ${numero}`}
        value={serie.kg}
        onChange={(e) => aoMudar('kg', e.target.value)}
      />
      <input
        className="field"
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        placeholder="0"
        aria-label={`Repetições, série ${numero}`}
        value={serie.reps}
        onChange={(e) => aoMudar('reps', e.target.value)}
      />
    </>
  )
}

export function Treino({ hoje }: { hoje: Date }) {
  const dia = chaveDia(hoje)
  const eHoje = temTreino(dia)
  const diaDoTreino = eHoje ? dia : proximoDia(dia, temTreino)
  const plano = diaDoTreino ? PLANO[diaDoTreino] : null
  const [aberto, setAberto] = useState<string | null>(() =>
    plano && plano.tipo === 'treino' ? (plano.exercicios[0]?.id ?? null) : null,
  )

  if (!diaDoTreino || !plano || plano.tipo !== 'treino') {
    return (
      <header>
        <h1 className="page-title">Treino</h1>
        <p className="page-lead">Ainda não há nenhum treino no teu plano.</p>
      </header>
    )
  }

  return (
    <>
      <header>
        <h1 className="page-title">{eHoje ? 'Treino de hoje' : `Próximo treino: ${nomeCompleto(diaDoTreino)}`}</h1>
        <p className="page-lead">{plano.foco}</p>
      </header>

      {eHoje ? null : (
        <p className="muted">Hoje é dia de descanso. Podes já ver o que te espera e preparar-te.</p>
      )}

      <ul className="fav-list" aria-label="Exercícios">
        {plano.exercicios.map((e) => (
          <ExercicioCartao
            key={e.id}
            exercicio={e}
            aberto={aberto === e.id}
            aoAlternar={() => setAberto(aberto === e.id ? null : e.id)}
          />
        ))}
      </ul>
    </>
  )
}
