import { prefereMenosMovimento } from '../lib/movimento'
import type { PreferenciasTreino } from './preferencias'

/* O aviso de fim de descanso: um som curto e uma vibração. Sem ficheiros de áudio: o som é gerado no telemóvel. */

let contexto: AudioContext | null = null

function criarContexto(): AudioContext | null {
  const Construtor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  if (!Construtor) return null
  try {
    return new Construtor()
  } catch {
    return null
  }
}

/** O Android só deixa tocar sons depois de a pessoa tocar no ecrã: prepara-se no primeiro toque. */
export function prepararSom(): void {
  contexto ??= criarContexto()
  void contexto?.resume().catch(() => {})
}

export function tocarSom(): void {
  contexto ??= criarContexto()
  const c = contexto
  if (!c) return
  try {
    void c.resume().catch(() => {})
    // Três "bips" curtos.
    for (let i = 0; i < 3; i++) {
      const oscilador = c.createOscillator()
      const volume = c.createGain()
      const inicio = c.currentTime + i * 0.28
      oscilador.type = 'sine'
      oscilador.frequency.value = 880
      volume.gain.setValueAtTime(0.0001, inicio)
      volume.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.2)
      oscilador.connect(volume).connect(c.destination)
      oscilador.start(inicio)
      oscilador.stop(inicio + 0.22)
    }
  } catch {
    // Sem som: a vibração e o aviso no ecrã chegam.
  }
}

export function vibrar(): void {
  try {
    navigator.vibrate?.([200, 100, 200])
  } catch {
    // Sem vibração neste telemóvel.
  }
}

export function avisarFimDoDescanso(p: Pick<PreferenciasTreino, 'som' | 'vibracao'>): void {
  if (p.som) tocarSom()
  if (p.vibracao) vibrar()
}

/** Vibração curta para celebrar um recorde (só se a pessoa não pediu menos movimento). */
export function vibrarRecorde(): void {
  if (prefereMenosMovimento()) return
  try {
    navigator.vibrate?.([60, 40, 140])
  } catch {
    // Sem vibração neste telemóvel.
  }
}
