type Props = {
  pontos: readonly number[]
  /** Descrição para leitores de ecrã e legenda visível. */
  descricao: string
}

const LARGURA = 300
const ALTURA = 80
const MARGEM = 8

/** Gráfico de linha simples da carga ao longo das semanas. */
export function ProgressChart({ pontos, descricao }: Props) {
  if (pontos.length < 2) {
    return null
  }
  const minimo = Math.min(...pontos)
  const maximo = Math.max(...pontos)
  const intervalo = maximo - minimo || 1 // evita dividir por zero se a carga não mudou
  const passo = (LARGURA - MARGEM * 2) / (pontos.length - 1)

  const coordenadas = pontos.map((valor, i) => {
    const x = MARGEM + i * passo
    const y = ALTURA - MARGEM - ((valor - minimo) / intervalo) * (ALTURA - MARGEM * 2)
    return { x, y }
  })
  const linha = coordenadas.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const ultimo = coordenadas[coordenadas.length - 1]

  return (
    <figure style={{ margin: 0 }}>
      <svg
        className="chart"
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        role="img"
        aria-label={descricao}
      >
        <polyline
          points={linha}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coordenadas.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r="3" fill="var(--bg)" stroke="var(--primary)" strokeWidth="2" />
        ))}
        {ultimo ? <circle cx={ultimo.x} cy={ultimo.y} r="5" fill="var(--amber)" /> : null}
      </svg>
      <figcaption className="chart-caption">{descricao}</figcaption>
    </figure>
  )
}
