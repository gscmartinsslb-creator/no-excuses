export type PontoDoGrafico = {
  /** AAAA-MM-DD */
  data: string
  valor: number
  /** Marca o ponto como um recorde (fica a laranja). */
  recorde?: boolean
}

type Props = {
  pontos: readonly PontoDoGrafico[]
  /** A unidade dos valores, para os números do eixo: "kg", "rep." ou "s". */
  unidade: string
  /** Descrição para leitores de ecrã e legenda visível. */
  descricao: string
}

const LARGURA = 320
const ALTURA = 120
const ESQUERDA = 44 // espaço para os números do eixo
const DIREITA = 12
const TOPO = 12
const BASE = ALTURA - 22 // por baixo ficam as datas

function ddmm(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function numero(valor: number): string {
  return String(Math.round(valor * 100) / 100).replace('.', ',')
}

/** Gráfico de linha da evolução de um exercício, com os valores nas pontas e os recordes assinalados. */
export function ProgressChart({ pontos, unidade, descricao }: Props) {
  if (pontos.length < 2) {
    return null
  }
  const valores = pontos.map((p) => p.valor)
  const minimo = Math.min(...valores)
  const maximo = Math.max(...valores)
  const plano = maximo === minimo // sem variação: a linha fica a meio
  const intervalo = maximo - minimo || 1
  const passo = (LARGURA - ESQUERDA - DIREITA) / (pontos.length - 1)

  const coordenadas = pontos.map((p, i) => ({
    x: ESQUERDA + i * passo,
    y: plano ? (TOPO + BASE) / 2 : BASE - ((p.valor - minimo) / intervalo) * (BASE - TOPO),
    recorde: p.recorde === true,
  }))
  const linha = coordenadas.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const ultimo = coordenadas[coordenadas.length - 1]
  const primeiraData = pontos[0]?.data
  const ultimaData = pontos[pontos.length - 1]?.data
  const haRecordes = coordenadas.some((c) => c.recorde)

  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${LARGURA} ${ALTURA}`} role="img" aria-label={descricao}>
        {/* Eixo: o valor mais alto e o mais baixo */}
        <line x1={ESQUERDA} y1={TOPO} x2={LARGURA - DIREITA} y2={TOPO} stroke="var(--border)" strokeDasharray="2 3" />
        <line x1={ESQUERDA} y1={BASE} x2={LARGURA - DIREITA} y2={BASE} stroke="var(--border)" />
        {plano ? (
          <text x={ESQUERDA - 6} y={(TOPO + BASE) / 2 + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
            {numero(maximo)} {unidade}
          </text>
        ) : (
          <>
            <text x={ESQUERDA - 6} y={TOPO + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
              {numero(maximo)} {unidade}
            </text>
            <text x={ESQUERDA - 6} y={BASE + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
              {numero(minimo)} {unidade}
            </text>
          </>
        )}
        {/* Datas: a primeira e a última */}
        {primeiraData ? (
          <text x={ESQUERDA} y={ALTURA - 6} textAnchor="start" fontSize="10" fill="var(--muted)">
            {ddmm(primeiraData)}
          </text>
        ) : null}
        {ultimaData ? (
          <text x={LARGURA - DIREITA} y={ALTURA - 6} textAnchor="end" fontSize="10" fill="var(--muted)">
            {ddmm(ultimaData)}
          </text>
        ) : null}

        <polyline
          points={linha}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coordenadas.map((c, i) =>
          c.recorde ? (
            <circle key={i} cx={c.x} cy={c.y} r="5" fill="var(--amber)" stroke="var(--amber-deep)" strokeWidth="1.5" />
          ) : (
            <circle key={i} cx={c.x} cy={c.y} r="3" fill="var(--bg)" stroke="var(--primary)" strokeWidth="2" />
          ),
        )}
        {ultimo && !ultimo.recorde ? <circle cx={ultimo.x} cy={ultimo.y} r="4.5" fill="var(--primary)" /> : null}
      </svg>
      <figcaption className="chart-caption">
        {descricao}
        {haRecordes ? ' Os pontos laranja são recordes.' : ''}
      </figcaption>
    </figure>
  )
}
