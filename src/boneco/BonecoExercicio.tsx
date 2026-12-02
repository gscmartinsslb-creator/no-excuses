import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { prefereMenosMovimento } from '../lib/movimento'
import { desenhar, TELA } from './desenho'
import { construir } from './esqueleto'
import { poseNoInstante } from './interpolar'
import type { Animacao } from './tipos'

const VISTAS = [
  { nome: 'De lado', yaw: 0 },
  { nome: 'Em 3/4', yaw: 35 },
  { nome: 'De frente', yaw: 90 },
] as const

/**
 * Boneco que faz o movimento do exercício. É uma ilustração esquemática desenhada pelo próprio site
 * (sem ficheiros, sem pedidos à internet): serve para dar uma ideia do gesto, não para ensinar técnica.
 * Podes parar, rodar com o dedo ou escolher a vista. Se o telemóvel pede menos movimento, começa parado.
 */
export function BonecoExercicio({ animacao, nomeDoExercicio }: { animacao: Animacao; nomeDoExercicio: string }) {
  const [aTocar, setATocar] = useState(() => !prefereMenosMovimento())
  const [yaw, setYaw] = useState(animacao.vista ?? 35)
  const [instante, setInstante] = useState(0)
  const arrasto = useRef<{ x: number; yaw: number } | null>(null)

  useEffect(() => {
    if (!aTocar) return
    let quadro = 0
    let ultimo: number | null = null
    const passo = (agora: number) => {
      if (ultimo === null) ultimo = agora
      // Cerca de 30 imagens por segundo chega e poupa bateria.
      if (agora - ultimo >= 33) {
        const delta = (agora - ultimo) / 1000
        ultimo = agora
        setInstante((t) => t + delta)
      }
      quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [aTocar])

  const formas = useMemo(() => {
    const juntas = construir(poseNoInstante(animacao, instante))
    return desenhar(juntas, animacao.adereco ?? [], { yaw }, animacao.centroX ?? 0)
  }, [animacao, instante, yaw])

  function comecarArrasto(e: PointerEvent<HTMLDivElement>) {
    arrasto.current = { x: e.clientX, yaw }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function arrastar(e: PointerEvent<HTMLDivElement>) {
    const a = arrasto.current
    if (a) setYaw(a.yaw - (e.clientX - a.x) * 0.6)
  }
  function largarArrasto() {
    arrasto.current = null
  }

  const vistaAtual = VISTAS.find((v) => Math.abs((((yaw - v.yaw) % 360) + 540) % 360 - 180) < 1)

  return (
    <div className="boneco">
      <div
        className="boneco-tela"
        onPointerDown={comecarArrasto}
        onPointerMove={arrastar}
        onPointerUp={largarArrasto}
        onPointerCancel={largarArrasto}
      >
        <svg
          viewBox={`0 0 ${TELA.largura} ${TELA.altura}`}
          role="img"
          aria-label={`Ilustração animada do exercício: ${nomeDoExercicio}`}
        >
          {formas.map((f, i) => {
            if (f.tipo === 'linha') {
              return (
                <line
                  key={i}
                  x1={f.x1}
                  y1={f.y1}
                  x2={f.x2}
                  y2={f.y2}
                  stroke={f.cor}
                  strokeWidth={f.largura}
                  strokeLinecap="round"
                />
              )
            }
            if (f.tipo === 'circulo') return <circle key={i} cx={f.cx} cy={f.cy} r={f.r} fill={f.cor} />
            return <polygon key={i} points={f.pontos} fill={f.cor} stroke={f.contorno} />
          })}
        </svg>
      </div>

      <div className="boneco-controlos">
        <button type="button" className="btn btn--pequeno" onClick={() => setATocar((t) => !t)}>
          {aTocar ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {aTocar ? 'Parar' : 'Reproduzir'}
        </button>
        <div className="boneco-vistas" role="group" aria-label="Ângulo de visão">
          {VISTAS.map((v) => (
            <button
              key={v.nome}
              type="button"
              className="btn btn--pequeno"
              aria-pressed={vistaAtual?.yaw === v.yaw}
              onClick={() => setYaw(v.yaw)}
            >
              {v.nome}
            </button>
          ))}
        </div>
      </div>
      <p className="muted boneco-nota">
        Ilustração esquemática do movimento, só para teres uma ideia: não substitui um treinador. Arrasta para rodar.
      </p>
    </div>
  )
}
