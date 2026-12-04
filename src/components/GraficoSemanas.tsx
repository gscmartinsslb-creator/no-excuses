import type { SemanaDoGrafico } from '../progresso/semanas'

const LARGURA = 320
const ALTURA = 140
const BASE = ALTURA - 22 // onde as barras assentam; por baixo ficam as datas
const TOPO = 14

function ddmm(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

/**
 * Barras com os treinos de cada semana, e uma linha tracejada na meta semanal.
 * As semanas que cumpriram a meta ficam a azul; as outras, a cinzento; a semana em curso tem contorno.
 */
export function GraficoSemanas({ semanas, meta }: { semanas: readonly SemanaDoGrafico[]; meta: number }) {
  if (semanas.length === 0) return null

  const maximo = Math.max(meta, ...semanas.map((s) => s.feitos), 1)
  const altura = (n: number) => (n / maximo) * (BASE - TOPO)
  const larguraColuna = LARGURA / semanas.length
  const larguraBarra = Math.min(26, larguraColuna - 8)
  const yMeta = BASE - altura(meta)

  const cumpridas = semanas.filter((s) => !s.emCurso && !s.pausada && s.feitos >= (s.meta ?? meta)).length
  const passadas = semanas.filter((s) => !s.emCurso && !s.pausada).length
  const descricao = `Treinos por semana nas últimas ${semanas.length} semanas: ${semanas
    .map((s) => `${s.feitos}${s.emCurso ? ' (semana em curso)' : ''}${s.pausada ? ' (semana de pausa)' : ''}`)
    .join(', ')}. Meta: ${meta} por semana.`

  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${LARGURA} ${ALTURA}`} role="img" aria-label={descricao}>
        <line x1="0" y1={BASE} x2={LARGURA} y2={BASE} stroke="var(--border)" strokeWidth="1" />
        {semanas.map((s, i) => {
          const x = i * larguraColuna + (larguraColuna - larguraBarra) / 2
          const h = altura(s.feitos)
          const cumprida = !s.pausada && s.feitos >= (s.meta ?? meta)
          const cor = cumprida ? 'var(--primary)' : 'var(--bar-past)'
          return (
            <g key={s.inicio}>
              {s.feitos > 0 ? (
                <rect
                  x={x}
                  y={BASE - h}
                  width={larguraBarra}
                  height={h}
                  rx="4"
                  fill={s.emCurso && !cumprida ? 'none' : cor}
                  stroke={s.emCurso ? 'var(--primary)' : 'none'}
                  strokeWidth="1.5"
                  strokeDasharray={s.emCurso && !cumprida ? '3 2' : undefined}
                />
              ) : null}
              {s.feitos > 0 ? (
                <text x={x + larguraBarra / 2} y={BASE - h - 4} textAnchor="middle" fontSize="10" fill="var(--text)">
                  {s.feitos}
                </text>
              ) : null}
              <text x={x + larguraBarra / 2} y={ALTURA - 6} textAnchor="middle" fontSize="9" fill="var(--muted)">
                {s.pausada ? 'pausa' : s.emCurso ? 'agora' : ddmm(s.inicio)}
              </text>
            </g>
          )
        })}
        <line x1="0" y1={yMeta} x2={LARGURA} y2={yMeta} stroke="var(--amber-deep)" strokeWidth="1.5" strokeDasharray="4 3" />
      </svg>
      <figcaption className="chart-caption">
        A linha tracejada é a tua meta ({meta} {meta === 1 ? 'treino' : 'treinos'} por semana).{' '}
        {passadas > 0 ? `Cumpriste a meta em ${cumpridas} das últimas ${passadas} semanas.` : ''}
      </figcaption>
    </figure>
  )
}
