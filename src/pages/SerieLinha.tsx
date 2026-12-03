import { Check, CircleAlert, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState, type FocusEvent } from 'react'
import type { Resultado } from '../dados/tipos'
import { validarSerie } from '../progresso/serie'

/** Passado este tempo sem escreveres, a série guarda-se sozinha (se estiver completa e válida). */
const ATRASO_AUTOGUARDAR_MS = 1000

type Valores = { kg: string; reps: string }
type EstadoSerie = 'vazio' | 'a-guardar' | 'guardada' | 'erro'

type Props = {
  exercicioKey: string
  numero: number
  /** Valores já guardados na base de dados, se existirem. */
  inicial: Valores | null
  pesoOpcional: boolean
  emSegundos: boolean
  sugestaoKg: number | undefined
  /** `nova` = é a primeira vez que esta série é guardada (e não a edição de uma que já existia). */
  aoGuardar: (serie: { numero: number; reps: number; pesoKg: number }, info: { nova: boolean }) => Promise<Resultado<null>>
  aoApagar: () => Promise<Resultado<null>>
}

/**
 * Uma linha do registo: carga e repetições de uma série.
 * Guarda sozinha: quando saís da linha, ou 1 segundo depois de parares de escrever.
 * Só mostra erros quando saís da linha (não enquanto ainda estás a escrever).
 */
export function SerieLinha({
  exercicioKey,
  numero,
  inicial,
  pesoOpcional,
  emSegundos,
  sugestaoKg,
  aoGuardar,
  aoApagar,
}: Props) {
  const [kg, setKg] = useState(inicial?.kg ?? '')
  const [reps, setReps] = useState(inicial?.reps ?? '')
  const [estado, setEstado] = useState<EstadoSerie>(inicial ? 'guardada' : 'vazio')
  const [mensagem, setMensagem] = useState<string | null>(null)

  // As versões "vivas" dos valores: os temporizadores e pedidos em curso leem sempre o mais recente.
  const valores = useRef<Valores>({ kg: inicial?.kg ?? '', reps: inicial?.reps ?? '' })
  const persistido = useRef<Valores | null>(inicial)
  const emCurso = useRef(false)
  const pendente = useRef<{ silencioso: boolean } | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
      clearTimeout(temporizador.current)
    }
  }, [])

  async function tentar(silencioso: boolean) {
    const atual = { kg: valores.current.kg.trim(), reps: valores.current.reps.trim() }

    // Tudo vazio: se havia uma série guardada, apaga-a.
    if (atual.kg === '' && atual.reps === '') {
      if (!persistido.current) {
        if (montado.current) {
          setEstado('vazio')
          setMensagem(null)
        }
        return
      }
      if (montado.current) setEstado('a-guardar')
      const r = await aoApagar()
      if (!montado.current) return
      if (r.ok) {
        persistido.current = null
        setEstado('vazio')
        setMensagem(null)
      } else {
        setEstado('erro')
        setMensagem(r.erro)
      }
      return
    }

    const v = validarSerie(atual.kg, atual.reps, pesoOpcional, emSegundos)
    if (!v.ok) {
      // A meio de escrever não se incomoda; ao sair da linha explica-se o que falta.
      if (!silencioso && montado.current) {
        setEstado('erro')
        setMensagem(v.erro)
      }
      return
    }

    const p = persistido.current
    if (p && p.kg === atual.kg && p.reps === atual.reps) {
      if (montado.current) {
        setEstado('guardada')
        setMensagem(null)
      }
      return
    }

    if (montado.current) {
      setEstado('a-guardar')
      setMensagem(null)
    }
    const r = await aoGuardar({ numero, reps: v.reps, pesoKg: v.pesoKg }, { nova: persistido.current === null })
    if (!montado.current) return
    if (r.ok) {
      persistido.current = atual
      setEstado('guardada')
    } else {
      setEstado('erro')
      setMensagem(r.erro)
    }
  }

  /** Corre um pedido de cada vez; se entretanto houve mais alterações, repete com os valores novos. */
  async function guardar(silencioso: boolean) {
    if (emCurso.current) {
      pendente.current = { silencioso: silencioso && (pendente.current?.silencioso ?? true) }
      return
    }
    emCurso.current = true
    try {
      let seguinte: { silencioso: boolean } | null = { silencioso }
      while (seguinte) {
        pendente.current = null
        await tentar(seguinte.silencioso)
        seguinte = pendente.current
      }
    } finally {
      emCurso.current = false
    }
  }

  function aoMudar(campo: keyof Valores, valor: string) {
    valores.current = { ...valores.current, [campo]: valor }
    if (campo === 'kg') setKg(valor)
    else setReps(valor)
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => void guardar(true), ATRASO_AUTOGUARDAR_MS)
  }

  function aoSairDoCampo(evento: FocusEvent<HTMLInputElement>) {
    // Passar da carga para as repetições (ou ao contrário) ainda é "estar na mesma linha".
    const destino = evento.relatedTarget
    if (destino instanceof HTMLElement && destino.dataset.serie === `${exercicioKey}:${numero}`) return
    clearTimeout(temporizador.current)
    void guardar(false)
  }

  const idSerie = `${exercicioKey}:${numero}`
  const etiquetaReps = emSegundos ? 'Segundos' : 'Repetições'

  return (
    <>
      <span className="set-n">{numero}</span>
      <input
        className="field"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={sugestaoKg !== undefined ? String(sugestaoKg) : '0'}
        aria-label={`Carga em kg, série ${numero}`}
        aria-invalid={estado === 'erro' ? true : undefined}
        data-serie={idSerie}
        value={kg}
        onChange={(e) => aoMudar('kg', e.target.value)}
        onBlur={aoSairDoCampo}
      />
      <input
        className="field"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        aria-label={`${etiquetaReps}, série ${numero}`}
        aria-invalid={estado === 'erro' ? true : undefined}
        data-serie={idSerie}
        value={reps}
        onChange={(e) => aoMudar('reps', e.target.value)}
        onBlur={aoSairDoCampo}
      />
      <span className="set-estado" role="status">
        {estado === 'guardada' ? (
          <>
            <Check size={18} aria-hidden="true" color="var(--success)" />
            <span className="sr-only">Série {numero} guardada</span>
          </>
        ) : null}
        {estado === 'a-guardar' ? (
          <>
            <LoaderCircle size={18} aria-hidden="true" className="girar" color="var(--muted)" />
            <span className="sr-only">A guardar a série {numero}</span>
          </>
        ) : null}
        {estado === 'erro' ? <CircleAlert size={18} aria-hidden="true" color="var(--danger-text)" /> : null}
      </span>
      {mensagem ? (
        <p className="error-text set-erro" role="alert">
          Série {numero}: {mensagem}
        </p>
      ) : null}
    </>
  )
}
