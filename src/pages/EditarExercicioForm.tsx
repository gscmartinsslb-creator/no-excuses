import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import type { Resultado } from '../dados/tipos'
import { validarParametros, type CamposParametros, type ErrosParametros } from '../plano/exercicioProprio'
import type { ExercicioPlano, ParametrosExercicio } from '../plano/tipos'

type Props = {
  exercicio: ExercicioPlano
  /** Medido em segundos (muda o texto dos campos). */
  tempo: boolean
  aoGuardar: (parametros: ParametrosExercicio) => Promise<Resultado<null>>
  aoCancelar: () => void
}

/** Mudar séries, repetições (ou segundos) e descanso de um exercício que já está no plano. */
export function EditarExercicioForm({ exercicio, tempo, aoGuardar, aoCancelar }: Props) {
  const [campos, setCampos] = useState<CamposParametros>({
    series: String(exercicio.series),
    repsMin: String(exercicio.repsMin),
    repsMax: String(exercicio.repsMax),
    descanso: String(exercicio.descansoSeg),
  })
  const [erros, setErros] = useState<ErrosParametros>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Marca imediata contra toques duplos.
  const emCurso = useRef(false)
  const unidade = tempo ? 'segundos' : 'repetições'
  const id = `edit-${exercicio.id ?? exercicio.exercicioKey}`

  function mudar(campo: keyof CamposParametros, valor: string) {
    setCampos((c) => ({ ...c, [campo]: valor }))
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (emCurso.current) return
    const r = validarParametros(campos, tempo)
    setErroGeral(null)
    if (!r.ok) {
      setErros(r.erros)
      return
    }
    setErros({})
    emCurso.current = true
    setAGuardar(true)
    try {
      const guardado = await aoGuardar(r.valor)
      if (guardado.ok) aoCancelar()
      else setErroGeral(guardado.erro)
    } catch {
      setErroGeral('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={submeter} noValidate aria-label="Mudar séries e descanso">
      <Campo
        id={`${id}-series`}
        etiqueta="Séries"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={campos.series}
        onChange={(e) => mudar('series', e.target.value)}
        erro={erros.series}
      />
      <div className="campos-duplos">
        <Campo
          id={`${id}-min`}
          etiqueta={`Mínimo de ${unidade}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={campos.repsMin}
          onChange={(e) => mudar('repsMin', e.target.value)}
          erro={erros.repsMin}
        />
        <Campo
          id={`${id}-max`}
          etiqueta={`Máximo de ${unidade}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={campos.repsMax}
          onChange={(e) => mudar('repsMax', e.target.value)}
          erro={erros.repsMax}
        />
      </div>
      <Campo
        id={`${id}-descanso`}
        etiqueta="Descanso entre séries (segundos)"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={campos.descanso}
        onChange={(e) => mudar('descanso', e.target.value)}
        erro={erros.descanso}
      />
      {erroGeral ? (
        <p className="alert alert--error" role="alert">
          {erroGeral}
        </p>
      ) : null}
      <div className="form-acoes">
        <button type="button" className="btn" onClick={aoCancelar} disabled={aGuardar}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary" disabled={aGuardar}>
          {aGuardar ? 'A guardar…' : 'Guardar mudanças'}
        </button>
      </div>
    </form>
  )
}
