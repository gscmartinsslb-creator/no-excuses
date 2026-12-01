import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import type { Resultado } from '../dados/tipos'
import {
  camposIniciais,
  NOMES_DOS_GRUPOS,
  validarExercicioProprio,
  type CamposExercicioProprio,
  type ErrosExercicioProprio,
} from '../plano/exercicioProprio'
import { GRUPOS, type NovoExercicioProprio } from '../plano/tipos'

type Props = {
  /** Nome do dia onde o exercício vai ficar (para o dizer à pessoa). */
  nomeDoDia: string
  aoGuardar: (exercicio: NovoExercicioProprio) => Promise<Resultado<null>>
  aoCancelar: () => void
}

export function ExercicioProprioForm({ nomeDoDia, aoGuardar, aoCancelar }: Props) {
  const [campos, setCampos] = useState<CamposExercicioProprio>(camposIniciais)
  const [erros, setErros] = useState<ErrosExercicioProprio>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Uma "marca" imediata (o estado só atualiza entre eventos): garante que toques muito rápidos guardam uma só vez.
  const emCurso = useRef(false)

  function mudar<K extends keyof CamposExercicioProprio>(campo: K, valor: CamposExercicioProprio[K]) {
    setCampos((c) => ({ ...c, [campo]: valor }))
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    if (emCurso.current) return

    const resultado = validarExercicioProprio(campos)
    setErroGeral(null)
    if (!resultado.ok) {
      setErros(resultado.erros)
      return
    }
    setErros({})

    emCurso.current = true
    setAGuardar(true)
    try {
      const r = await aoGuardar(resultado.valor)
      if (r.ok) aoCancelar()
      else setErroGeral(r.erro)
    } catch {
      setErroGeral('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  const unidade = campos.tempo ? 'segundos' : 'repetições'

  return (
    <section className="card exercicio-form" aria-labelledby="titulo-novo-exercicio">
      <h2 className="section-title" id="titulo-novo-exercicio">
        Novo exercício meu
      </h2>
      <p className="muted">Fica no fim do treino de {nomeDoDia}.</p>

      <form className="auth-form" onSubmit={submeter} noValidate>
        <Campo
          id="novo-nome"
          etiqueta="Nome do exercício"
          type="text"
          autoComplete="off"
          value={campos.nome}
          onChange={(e) => mudar('nome', e.target.value)}
          erro={erros.nome}
        />

        <div className="field-group">
          <label htmlFor="novo-grupo" className="label">
            Grupo muscular
          </label>
          <select
            id="novo-grupo"
            className="input"
            value={campos.grupo}
            onChange={(e) => mudar('grupo', e.target.value as CamposExercicioProprio['grupo'])}
            aria-invalid={erros.grupo ? true : undefined}
            aria-describedby={erros.grupo ? 'novo-grupo-erro' : undefined}
          >
            <option value="">Escolhe…</option>
            {GRUPOS.map((g) => (
              <option key={g} value={g}>
                {NOMES_DOS_GRUPOS[g]}
              </option>
            ))}
          </select>
          {erros.grupo ? (
            <p id="novo-grupo-erro" className="error-text">
              {erros.grupo}
            </p>
          ) : null}
        </div>

        <label className="consentimento">
          <input type="checkbox" checked={campos.tempo} onChange={(e) => mudar('tempo', e.target.checked)} />
          <span>Medido em segundos (por exemplo, uma prancha)</span>
        </label>

        <Campo
          id="novo-series"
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
            id="novo-reps-min"
            etiqueta={`Mínimo de ${unidade}`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={campos.repsMin}
            onChange={(e) => mudar('repsMin', e.target.value)}
            erro={erros.repsMin}
          />
          <Campo
            id="novo-reps-max"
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
          id="novo-descanso"
          etiqueta="Descanso entre séries (segundos)"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={campos.descanso}
          onChange={(e) => mudar('descanso', e.target.value)}
          erro={erros.descanso}
        />

        <Campo
          id="novo-video"
          etiqueta="Link do vídeo (opcional)"
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={campos.video}
          onChange={(e) => mudar('video', e.target.value)}
          erro={erros.video}
          ajuda="Um link do YouTube que explique o exercício."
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
            {aGuardar ? 'A guardar…' : 'Guardar exercício'}
          </button>
        </div>
      </form>
    </section>
  )
}
