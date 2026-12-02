import { ANIMACOES } from './animacoes'
import type { Animacao } from './tipos'

/* Que animação do boneco usar em cada exercício da biblioteca. Os exercícios que a pessoa cria não têm boneco. */

export const ANIMACAO_DO_EXERCICIO: Readonly<Record<string, string>> = {
  // Peito
  'supino-halteres': 'supino-halteres',
  'crucifixo-halteres': 'crucifixo-banco',
  'fundos-paralelas': 'fundos-paralelas',
  'supino-plano': 'supino-barra',
  'supino-inclinado': 'supino-inclinado',
  'supino-maquina': 'press-maquina',
  'press-chao-halteres': 'press-chao',
  flexoes: 'flexoes',
  'flexoes-inclinadas': 'flexoes-inclinadas',
  'flexoes-pes-elevados': 'flexoes-pes-elevados',
  'flexoes-diamante': 'flexoes-diamante',
  'peck-deck': 'fecho-peito',
  'crucifixo-polia': 'crucifixo-polia',
  'aberturas-chao': 'aberturas-chao',
  // Costas
  'remada-t': 'remada-barra',
  'puxada-fechada': 'puxada',
  'pullover-halter': 'pullover-halter',
  'hiperextensoes': 'hiperextensao',
  'barra-fixa': 'barra-fixa',
  'puxada-alta': 'puxada',
  'puxada-neutra': 'puxada',
  'remada-barra': 'remada-barra',
  'remada-sentado': 'remada-sentado',
  'remada-maquina': 'remada-sentado',
  'remada-halter': 'remada-unilateral',
  'remada-invertida': 'remada-invertida',
  'pullover-polia': 'pullover-polia',
  superman: 'superman',
  'elevacao-y-deitado': 'elevacao-y',
  // Ombros
  'elevacoes-frontais': 'elevacao-frontal',
  'remada-alta': 'remada-alta',
  'arnold-press': 'press-ombros-halteres',
  'press-barra-pe': 'press-ombros-barra',
  'press-militar': 'press-ombros-halteres',
  'press-ombros-maquina': 'press-ombros-halteres',
  'pike-pushup': 'pike',
  'elevacoes-laterais': 'elevacoes-laterais',
  'elevacoes-posteriores': 'elevacao-posterior',
  'face-pull': 'face-pull',
  'elevacao-t-deitado': 'elevacao-t',
  // Braços
  'rosca-scott': 'rosca-scott',
  'rosca-concentrada': 'rosca-concentrada',
  'skullcrusher': 'skullcrusher',
  'kickback-triceps': 'kickback-triceps',
  'supino-fechado': 'supino-barra',
  'rosca-direta': 'rosca-barra',
  'rosca-martelo': 'rosca',
  'rosca-halteres': 'rosca-alternada',
  'rosca-polia': 'rosca-polia',
  'extensoes-triceps': 'extensao-triceps',
  'triceps-frances': 'triceps-frances',
  'fundos-banco': 'fundos-banco',
  // Pernas
  'agachamento-frontal': 'agachamento-frontal',
  'agachamento-sumo': 'agachamento-sumo',
  'flexao-pernas-sentado': 'flexao-pernas-sentado',
  'agachamento-barra': 'agachamento-barra',
  'leg-press': 'leg-press',
  'agachamento-goblet': 'agachamento-goblet',
  'agachamento-livre': 'agachamento-livre',
  'afundo-halteres': 'afundo',
  'subida-degrau': 'subida-degrau',
  'agachamento-bulgaro': 'bulgaro',
  'afundo-livre': 'afundo-livre',
  'extensao-pernas': 'extensao-pernas',
  'flexao-pernas-deitado': 'flexao-pernas',
  // Anca e glúteos
  'peso-morto': 'peso-morto',
  'peso-morto-romeno': 'romeno-barra',
  'hip-thrust': 'hip-thrust',
  'stiff-halteres': 'romeno-halteres',
  'ponte-halter': 'ponte-halter',
  'ponte-unilateral': 'ponte-unilateral',
  'ponte-gluteos': 'ponte',
  // Gémeos
  'gemeos-sentado': 'gemeos-sentado',
  'abducao-ancas': 'abducao-ancas',
  'gemeos-maquina': 'gemeos',
  'gemeos-pe': 'gemeos',
  // Core
  'rolo-abdominal': 'rolo-abdominal',
  'elevacao-joelhos-suspenso': 'elevacao-joelhos',
  prancha: 'prancha',
  'dead-bug': 'dead-bug',
  'elevacao-pernas': 'elevacao-pernas',
  'abdominais-crunch': 'crunch',
  'bird-dog': 'bird-dog',
  'prancha-lateral': 'prancha-lateral',
  'abdominal-polia': 'abdominal-polia',
}

/** A animação de um exercício, ou null quando não há (os exercícios que a pessoa criou não têm). */
export function animacaoDoExercicio(chave: string): Animacao | null {
  const id = ANIMACAO_DO_EXERCICIO[chave]
  return id ? (ANIMACOES[id] ?? null) : null
}
