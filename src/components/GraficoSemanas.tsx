import type { SemanaDoGrafico } from '../progresso/semanas'

const LARGURA = 320
const ALTURA = 140
const BASE = ALTURA - 22 // onde as barras assentam; por baixo ficam as datas
const TOPO = 14

function ddmm(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

const treinos = (n: number) => `${n} ${n === 1 ? 'treino' : 'treinos'}`

/**
 * A linha tracejada da meta, semana a semana: em degrau quando a meta mudou (mudança de plano)
 * e interrompida nas semanas de pausa (essas não pedem meta).
 */
export function caminhoDaMeta(
  semanas: readonly SemanaDoGrafico[],
  metaDe: (s: SemanaDoGrafico) => number,
  y: (n: number) => number,
  larguraColuna: number,
): string {
  let caminho = ''
  let ligado = false
  semanas.forEach((s, i) => {
    if (s.pausada || s.anterior) {
      ligado = false
      return
    }
    const yi = y(metaDe(s))
    const fim = (i + 1) * larguraColuna
    caminho += ligado ? ` V${yi} H${fim}` : `${caminho ? ' ' : ''}M${i * larguraColuna} ${yi} H${fim}`
    ligado = true
  })
  return caminho
}

/**
 * Barras com os treinos de cada semana, e uma linha tracejada na meta de cada semana.
 * As semanas que cumpriram a meta ficam a azul; as outras, a cinzento; a semana em curso tem contorno.
 * `meta` é a meta atual: vale para as semanas que não trazem a sua (`SemanaDoGrafico.meta`).
 */
export function GraficoSemanas({ semanas, meta }: { semanas: readonly SemanaDoGrafico[]; meta: number }) {
  if (semanas.length === 0) return null

  const metaDe = (s: SemanaDoGrafico) => s.meta ?? meta
  const semMeta = (s: SemanaDoGrafico) => s.pausada === true || s.anterior === true
  const comMeta = semanas.filter((s) => !semMeta(s))
  const metas = new Set(comMeta.map(metaDe))
  const metaMudou = metas.size > 1

  const maximo = Math.max(meta, ...comMeta.map(metaDe), ...semanas.map((s) => s.feitos), 1)
  const altura = (n: number) => (n / maximo) * (BASE - TOPO)
  const larguraColuna = LARGURA / semanas.length
  const larguraBarra = Math.min(26, larguraColuna - 8)
  const linhaDaMeta = caminhoDaMeta(semanas, metaDe, (n) => BASE - altura(n), larguraColuna)

  const cumpridas = semanas.filter((s) => !s.emCurso && !semMeta(s) && s.feitos >= metaDe(s)).length
  const passadas = semanas.filter((s) => !s.emCurso && !semMeta(s)).length
  const descricao = `Treinos por semana nas últimas ${semanas.length} semanas: ${semanas
    .map(
      (s) =>
        `${s.feitos}${metaMudou && !semMeta(s) ? ` de ${metaDe(s)}` : ''}${s.emCurso ? ' (semana em curso)' : ''}${s.pausada ? ' (semana de pausa)' : ''}${s.anterior ? ' (antes de começares)' : ''}`,
    )
    .join(', ')}. ${metaMudou ? `A meta mudou; a atual é ${meta} por semana.` : `Meta: ${meta} por semana.`}`

  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${LARGURA} ${ALTURA}`} role="img" aria-label={descricao}>
        <line x1="0" y1={BASE} x2={LARGURA} y2={BASE} stroke="var(--border)" strokeWidth="1" />
        {semanas.map((s, i) => {
          const x = i * larguraColuna + (larguraColuna - larguraBarra) / 2
          const h = altura(s.feitos)
          const cumprida = !semMeta(s) && s.feitos >= metaDe(s)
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
                {s.pausada ? 'pausa' : s.anterior ? '–' : s.emCurso ? 'agora' : ddmm(s.inicio)}
              </text>
            </g>
          )
        })}
        {linhaDaMeta ? (
          <path
            data-testid="linha-da-meta"
            d={linhaDaMeta}
            fill="none"
            stroke="var(--amber-deep)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        ) : null}
      </svg>
      <figcaption className="chart-caption">
        {metaMudou
          ? `A linha tracejada é a meta de cada semana: mudou quando mudaste de plano (agora são ${treinos(meta)} por semana).`
          : `A linha tracejada é a tua meta (${treinos(meta)} por semana).`}{' '}
        {passadas > 0 ? `Cumpriste a meta em ${cumpridas} das últimas ${passadas} semanas.` : ''}
      </figcaption>
    </figure>
  )
}
