import { segundaDaSemana, somarDias } from '../lib/datas'
import { NOMES_DOS_GRUPOS } from '../plano/exercicioProprio'
import type { Grupo } from '../plano/tipos'
import type { SeriesDoMusculo } from '../progresso/tipos'

export type LinhaDoMusculo = {
  grupo: string
  nome: string
  estaSemana: number
  semanaPassada: number
}

/** Séries por grupo muscular: esta semana e a anterior. Só aparecem os grupos com séries numa delas. */
export function resumoPorMusculo(linhas: readonly SeriesDoMusculo[], hoje: string): LinhaDoMusculo[] {
  const esta = segundaDaSemana(hoje)
  const passada = somarDias(esta, -7)
  const grupos = new Map<string, LinhaDoMusculo>()
  for (const l of linhas) {
    if (l.semana !== esta && l.semana !== passada) continue
    const atual = grupos.get(l.grupo) ?? {
      grupo: l.grupo,
      nome: NOMES_DOS_GRUPOS[l.grupo as Grupo] ?? l.grupo,
      estaSemana: 0,
      semanaPassada: 0,
    }
    if (l.semana === esta) atual.estaSemana += l.series
    else atual.semanaPassada += l.series
    grupos.set(l.grupo, atual)
  }
  return [...grupos.values()]
    .filter((g) => g.estaSemana > 0 || g.semanaPassada > 0)
    .sort((a, b) => b.estaSemana - a.estaSemana || b.semanaPassada - a.semanaPassada || a.nome.localeCompare(b.nome, 'pt'))
}
