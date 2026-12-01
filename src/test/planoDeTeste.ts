import type { Plano } from '../plano/tipos'

/** O plano antigo (terça e quinta) em formato de plano real, para os testes dos ecrãs. */
export const PLANO_DE_TESTE: Plano = {
  diasPorSemana: 2,
  dias: [
    {
      id: 'dia-terca',
      posicao: 1,
      diaSemana: 2,
      nome: 'Empurrar',
      foco: 'Peito, ombros e tríceps',
      exercicios: [
        { exercicioKey: 'supino-plano', series: 4, repsMin: 6, repsMax: 8, descansoSeg: 90 },
        { exercicioKey: 'supino-inclinado', series: 3, repsMin: 8, repsMax: 10, descansoSeg: 90 },
        { exercicioKey: 'press-militar', series: 3, repsMin: 8, repsMax: 10, descansoSeg: 90 },
        { exercicioKey: 'elevacoes-laterais', series: 3, repsMin: 12, repsMax: 15, descansoSeg: 60 },
        { exercicioKey: 'extensoes-triceps', series: 3, repsMin: 10, repsMax: 12, descansoSeg: 60 },
        { exercicioKey: 'triceps-frances', series: 3, repsMin: 8, repsMax: 12, descansoSeg: 60 },
      ],
    },
    {
      id: 'dia-quinta',
      posicao: 2,
      diaSemana: 4,
      nome: 'Puxar',
      foco: 'Costas, bíceps e abdominais',
      exercicios: [
        { exercicioKey: 'remada-barra', series: 4, repsMin: 6, repsMax: 8, descansoSeg: 90 },
        { exercicioKey: 'puxada-alta', series: 3, repsMin: 8, repsMax: 10, descansoSeg: 90 },
        { exercicioKey: 'remada-sentado', series: 3, repsMin: 10, repsMax: 12, descansoSeg: 90 },
        { exercicioKey: 'rosca-direta', series: 3, repsMin: 8, repsMax: 10, descansoSeg: 60 },
        { exercicioKey: 'rosca-martelo', series: 3, repsMin: 10, repsMax: 12, descansoSeg: 60 },
        { exercicioKey: 'prancha', series: 3, repsMin: 30, repsMax: 45, descansoSeg: 45 },
        { exercicioKey: 'elevacao-pernas', series: 3, repsMin: 12, repsMax: 15, descansoSeg: 45 },
      ],
    },
  ],
}
