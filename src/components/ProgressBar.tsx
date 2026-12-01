type Props = {
  label: string
  valor: number
  max: number
  /** Texto à direita, ex.: "1 de 2 treinos". */
  resumo: string
}

export function ProgressBar({ label, valor, max, resumo }: Props) {
  const percentagem = max > 0 ? Math.min(100, Math.max(0, (valor / max) * 100)) : 0
  return (
    <div className="progress">
      <div className="progress-head">
        <span>{label}</span>
        <strong>{resumo}</strong>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(valor, max)}
        aria-valuetext={resumo}
      >
        <div className="progress-fill" style={{ width: `${percentagem}%` }} />
      </div>
    </div>
  )
}
