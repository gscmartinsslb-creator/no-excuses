import type { PontoDoGrafico } from '../components/ProgressChart'
import type { Recorde } from './recordes'
import type { PontoHistorico } from './tipos'

export type EvolucaoDoExercicio = {
  pontos: PontoDoGrafico[]
  /** A unidade que o gráfico mostra: carga, repetições ou segundos. */
  unidade: 'kg' | 'rep.' | 's'
  descricao: string
}

function numero(valor: number): string {
  return String(Math.round(valor * 100) / 100).replace('.', ',')
}

/**
 * O que o gráfico de um exercício mostra. Se houve carga, mostra a carga (com os recordes assinalados);
 * se nunca houve (peso do corpo, tempo), mostra as repetições ou os segundos. Devolve null se há menos de 2 treinos.
 */
export function evolucaoDoExercicio(
  historico: readonly PontoHistorico[],
  recordes: readonly Recorde[] | null,
  emSegundos: boolean,
): EvolucaoDoExercicio | null {
  const ordenado = [...historico].sort((a, b) => a.data.localeCompare(b.data))
  const comCarga = ordenado.filter((p) => p.pesoKg > 0)

  if (comCarga.length >= 2) {
    const dasRecordes = new Set((recordes ?? []).filter((r) => r.exercicioKey === comCarga[0]?.exercicioKey).map((r) => r.data))
    const pontos = comCarga.map((p) => ({ data: p.data, valor: p.pesoKg, recorde: dasRecordes.has(p.data) }))
    const primeiro = comCarga[0]
    const ultimo = comCarga[comCarga.length - 1]
    if (!primeiro || !ultimo) return null
    return {
      pontos,
      unidade: 'kg',
      descricao: `Carga: de ${numero(primeiro.pesoKg)} kg para ${numero(ultimo.pesoKg)} kg em ${comCarga.length} treinos.`,
    }
  }

  // Sem carga (ou só uma vez com carga): mostra repetições ou segundos.
  if (comCarga.length === 0 && ordenado.length >= 2) {
    const primeiro = ordenado[0]
    const ultimo = ordenado[ordenado.length - 1]
    if (!primeiro || !ultimo) return null
    const nome = emSegundos ? 'Tempo' : 'Repetições'
    const sufixo = emSegundos ? ' s' : ''
    return {
      pontos: ordenado.map((p) => ({ data: p.data, valor: p.reps })),
      unidade: emSegundos ? 's' : 'rep.',
      descricao: `${nome}: de ${primeiro.reps}${sufixo} para ${ultimo.reps}${sufixo} em ${ordenado.length} treinos.`,
    }
  }
  return null
}
