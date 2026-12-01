import type { InputHTMLAttributes } from 'react'

type Props = {
  id: string
  etiqueta: string
  erro?: string | undefined
  ajuda?: string
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>

/** Campo de formulário com etiqueta, ajuda e mensagem de erro ligadas para leitores de ecrã. */
export function Campo({ id, etiqueta, erro, ajuda, ...resto }: Props) {
  const idErro = `${id}-erro`
  const idAjuda = `${id}-ajuda`
  const descricao = [erro ? idErro : null, ajuda ? idAjuda : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="field-group">
      <label htmlFor={id} className="label">
        {etiqueta}
      </label>
      <input
        id={id}
        className="input"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao}
        {...resto}
      />
      {ajuda ? (
        <p id={idAjuda} className="muted">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={idErro} className="error-text">
          {erro}
        </p>
      ) : null}
    </div>
  )
}
