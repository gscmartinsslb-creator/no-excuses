import { useEffect, useId, useRef, useState } from 'react'
import { useDados } from '../dados/contexto'
import { LIMITE_DA_NOTA } from '../progresso/tipos'

type Estado = 'quieto' | 'a-guardar' | 'guardada' | 'erro'

/**
 * Uma nota curta sobre um exercício num dia (ex.: «banco na 3.ª marca»).
 * Guarda sozinha ao sair do campo; texto vazio apaga a nota.
 */
export function NotaDoExercicio({
  data,
  exercicioKey,
  inicial,
  etiqueta = 'Nota',
}: {
  data: string
  exercicioKey: string
  inicial: string
  etiqueta?: string
}) {
  const dados = useDados()
  const id = useId()
  const [texto, setTexto] = useState(inicial)
  const [estado, setEstado] = useState<Estado>('quieto')
  const [erro, setErro] = useState<string | null>(null)
  const guardado = useRef(inicial)
  const emCurso = useRef(false)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  async function guardar() {
    const limpo = texto.trim()
    if (limpo === guardado.current.trim() || emCurso.current) return
    emCurso.current = true
    setEstado('a-guardar')
    setErro(null)
    const r = await dados.guardarNota(data, exercicioKey, limpo)
    emCurso.current = false
    if (!montado.current) return
    if (r.ok) {
      guardado.current = limpo
      setEstado('guardada')
    } else {
      setErro(r.erro)
      setEstado('erro')
    }
  }

  return (
    <div className="nota">
      <label htmlFor={id} className="muted">
        {etiqueta}
      </label>
      <textarea
        id={id}
        className="nota-campo"
        rows={2}
        maxLength={LIMITE_DA_NOTA}
        value={texto}
        placeholder="Ex.: banco na 3.ª marca, ombro a doer…"
        onChange={(e) => {
          setTexto(e.target.value)
          if (estado !== 'a-guardar') setEstado('quieto')
        }}
        onBlur={() => void guardar()}
      />
      <span className="muted nota-estado" role="status">
        {estado === 'a-guardar' ? 'A guardar…' : estado === 'guardada' ? 'Nota guardada' : `${texto.length}/${LIMITE_DA_NOTA}`}
      </span>
      {erro ? (
        <p className="alert alert--error" role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  )
}
