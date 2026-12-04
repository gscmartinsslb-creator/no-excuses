import type { RespostasGuardadas } from '../dados/tipos'
import type { Rascunho } from './rascunho'

const comVirgula = (n: number) => String(n).replace('.', ',')

/**
 * Para «Mudar o meu plano»: o questionário começa com as respostas que a pessoa já deu.
 * Os dias da semana vêm do plano ativo (o perfil só guarda quantos são).
 */
export function rascunhoDasRespostas(r: RespostasGuardadas, diasSemana: readonly number[]): Rascunho {
  return {
    objetivo: r.objetivo,
    nivel: r.nivel,
    diasPorSemana: r.diasPorSemana,
    diasSemana: [...diasSemana].sort((a, b) => a - b),
    equipamento: r.equipamento,
    duracaoMin: r.duracaoMin,
    corpo: r.corpo
      ? {
          saltar: false,
          idade: String(r.corpo.idade),
          altura: String(r.corpo.alturaCm),
          peso: comVirgula(r.corpo.pesoKg),
          sexo: r.corpo.sexo,
          consentimento: false, // o consentimento é um ato novo: nunca vem marcado
        }
      : { saltar: true, idade: '', altura: '', peso: '', sexo: null, consentimento: false },
  }
}
