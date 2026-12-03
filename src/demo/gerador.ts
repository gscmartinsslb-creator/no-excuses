import { segundaDaSemana, somarDias } from '../lib/datas'

/**
 * Alunos FICTÍCIOS para a demonstração do painel do treinador. Nenhum é uma pessoa real: nomes, números e
 * histórias são inventados. Os dados geram-se sempre da mesma maneira (gerador pseudoaleatório com semente fixa)
 * e acabam no dia de hoje, por isso a demonstração parece sempre "atual" e os testes são repetíveis.
 */

export type SerieDemo = { reps: number; kg: number }
export type ExercicioDoTreino = { chave: string; nome: string; series: SerieDemo[] }
export type TreinoDemo = { data: string; nome: string; duracaoMin: number; exercicios: ExercicioDoTreino[] }
export type SonoDemo = { data: string; horas: number; qualidade: number }
export type PesoDemo = { data: string; kg: number }
export type BemEstarDemo = { data: string; energia: number; humor: number }
export type ComidaDemo = { data: string; kcal: number; proteina: number }

export type AlunoDemo = {
  id: string
  nome: string
  idade: number
  objetivo: string
  nivel: string
  metaSemanal: number
  /** O que há de interessante para estudar neste aluno (aparece no painel). */
  foco: string
  treinos: TreinoDemo[]
  sono: SonoDemo[]
  peso: PesoDemo[]
  bemEstar: BemEstarDemo[]
  comida: ComidaDemo[]
  metasComida: { kcal: number; proteina: number }
}

export const SEMANAS_DE_HISTORICO = 12

type ExercicioPerfil = { chave: string; nome: string; kgInicial: number; passoSemanal: number; reps: number[] }
type TreinoPerfil = { nome: string; exercicios: ExercicioPerfil[] }
type Perfil = {
  id: string
  nome: string
  idade: number
  objetivo: string
  nivel: string
  metaSemanal: number
  foco: string
  /** Dias da semana preferidos (0 = segunda). */
  dias: number[]
  /** Quantos treinos fez em cada uma das 12 semanas, da mais antiga para a mais recente. */
  sessoes: number[]
  treinos: TreinoPerfil[]
  /** A carga deixa de subir a partir desta semana (0 a 11). */
  plateauApos?: number
  sono: { media: number; variacao: number }
  peso: { inicial: number; deltaSemanal: number }
  comida: { kcalMeta: number; kcalMedia: number; protMeta: number; protMedia: number }
  /** Ânimo de base (1 a 5). */
  animo: number
}

const SUPERIOR: TreinoPerfil = {
  nome: 'Superior',
  exercicios: [
    { chave: 'supino-plano', nome: 'Supino com barra', kgInicial: 40, passoSemanal: 1.5, reps: [8, 8, 7] },
    { chave: 'remada-barra', nome: 'Remada com barra', kgInicial: 35, passoSemanal: 1.25, reps: [10, 9, 8] },
    { chave: 'press-ombros', nome: 'Press de ombros com halteres', kgInicial: 14, passoSemanal: 0.5, reps: [10, 9, 8] },
  ],
}
const INFERIOR: TreinoPerfil = {
  nome: 'Inferior',
  exercicios: [
    { chave: 'agachamento-barra', nome: 'Agachamento com barra', kgInicial: 50, passoSemanal: 2, reps: [8, 8, 6] },
    { chave: 'peso-morto-romeno', nome: 'Peso morto romeno', kgInicial: 45, passoSemanal: 2, reps: [10, 9, 8] },
    { chave: 'leg-press', nome: 'Leg press', kgInicial: 100, passoSemanal: 4, reps: [12, 11, 10] },
  ],
}
const CORPO_INTEIRO: TreinoPerfil = {
  nome: 'Corpo inteiro',
  exercicios: [
    { chave: 'agachamento-goblet', nome: 'Agachamento goblet', kgInicial: 12, passoSemanal: 1, reps: [12, 12, 10] },
    { chave: 'supino-halteres', nome: 'Supino com halteres', kgInicial: 10, passoSemanal: 0.75, reps: [10, 10, 9] },
    { chave: 'puxada-fechada', nome: 'Puxada na polia', kgInicial: 30, passoSemanal: 1.5, reps: [12, 10, 10] },
  ],
}

const PERFIS: readonly Perfil[] = [
  {
    id: 'marta',
    nome: 'Marta Sousa',
    idade: 29,
    objetivo: 'Ganhar força',
    nivel: 'Intermédio',
    metaSemanal: 3,
    foco: 'Exemplo de aluna consistente: cumpre a meta todas as semanas e a carga sobe de forma regular.',
    dias: [0, 2, 4],
    sessoes: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    treinos: [SUPERIOR, INFERIOR, SUPERIOR],
    sono: { media: 7.6, variacao: 0.6 },
    peso: { inicial: 63, deltaSemanal: 0.05 },
    comida: { kcalMeta: 2300, kcalMedia: 2270, protMeta: 115, protMedia: 118 },
    animo: 4,
  },
  {
    id: 'rui',
    nome: 'Rui Fontes',
    idade: 34,
    objetivo: 'Ganhar massa muscular',
    nivel: 'Intermédio',
    metaSemanal: 3,
    foco: 'Começou bem e foi desaparecendo: a adesão desce de 3 para 0-1 treinos por semana. Dorme pouco e o humor baixa nas semanas fracas.',
    dias: [1, 3, 5],
    sessoes: [3, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0, 1],
    treinos: [SUPERIOR, INFERIOR],
    sono: { media: 5.9, variacao: 0.9 },
    peso: { inicial: 78, deltaSemanal: -0.1 },
    comida: { kcalMeta: 2900, kcalMedia: 2450, protMeta: 150, protMedia: 105 },
    animo: 2,
  },
  {
    id: 'ines',
    nome: 'Inês Calado',
    idade: 26,
    objetivo: 'Ganhar força',
    nivel: 'Intermédio',
    metaSemanal: 3,
    foco: 'Treina sempre, mas a carga está parada há semanas. A proteína fica abaixo da meta: vale a pena olhar para a alimentação.',
    dias: [0, 2, 5],
    sessoes: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    treinos: [INFERIOR, SUPERIOR, INFERIOR],
    plateauApos: 4,
    sono: { media: 7.1, variacao: 0.7 },
    peso: { inicial: 58, deltaSemanal: 0 },
    comida: { kcalMeta: 2100, kcalMedia: 1950, protMeta: 105, protMedia: 72 },
    animo: 3,
  },
  {
    id: 'tiago',
    nome: 'Tiago Pires',
    idade: 41,
    objetivo: 'Perder peso',
    nivel: 'Iniciante',
    metaSemanal: 3,
    foco: 'Irregular: semanas boas alternam com semanas fracas. O peso desce devagar e as calorias andam perto da meta.',
    dias: [1, 3, 6],
    sessoes: [2, 3, 1, 3, 1, 2, 3, 1, 3, 2, 1, 2],
    treinos: [CORPO_INTEIRO],
    sono: { media: 6.8, variacao: 0.9 },
    peso: { inicial: 96, deltaSemanal: -0.45 },
    comida: { kcalMeta: 2200, kcalMedia: 2250, protMeta: 130, protMedia: 122 },
    animo: 3,
  },
  {
    id: 'beatriz',
    nome: 'Beatriz Lemos',
    idade: 22,
    objetivo: 'Começar a treinar',
    nivel: 'Iniciante',
    metaSemanal: 2,
    foco: 'Iniciante que cumpre sempre os 2 treinos. A carga sobe depressa, como é normal no início.',
    dias: [1, 4],
    sessoes: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    treinos: [CORPO_INTEIRO],
    sono: { media: 7.9, variacao: 0.5 },
    peso: { inicial: 60, deltaSemanal: 0.02 },
    comida: { kcalMeta: 2000, kcalMedia: 2010, protMeta: 95, protMedia: 90 },
    animo: 4,
  },
  {
    id: 'hugo',
    nome: 'Hugo Valente',
    idade: 31,
    objetivo: 'Ganhar força',
    nivel: 'Avançado',
    metaSemanal: 4,
    foco: 'Treina 4 vezes por semana e bate recordes, mas dorme pouco. Interessante para acompanhar a recuperação.',
    dias: [0, 1, 3, 4],
    sessoes: [4, 4, 4, 4, 4, 4, 4, 3, 4, 4, 4, 4],
    treinos: [SUPERIOR, INFERIOR, SUPERIOR, INFERIOR],
    sono: { media: 5.8, variacao: 0.6 },
    peso: { inicial: 84, deltaSemanal: 0.08 },
    comida: { kcalMeta: 3100, kcalMedia: 3050, protMeta: 165, protMedia: 160 },
    animo: 3,
  },
]

/** Gerador pseudoaleatório pequeno e repetível (mulberry32). */
function semente(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
function gerador(s: number): () => number {
  let a = s
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const arredondar = (n: number, passo: number) => Math.round(n / passo) * passo

function gerarAluno(p: Perfil, hoje: string): AlunoDemo {
  const sorte = gerador(semente(p.id))
  const segundaDeHoje = segundaDaSemana(hoje)

  // Treinos
  const treinos: TreinoDemo[] = []
  let contador = 0
  for (let semana = 0; semana < SEMANAS_DE_HISTORICO; semana++) {
    const inicio = somarDias(segundaDeHoje, -7 * (SEMANAS_DE_HISTORICO - 1 - semana))
    const feitos = p.sessoes[semana] ?? 0
    for (let k = 0; k < feitos; k++) {
      const dia = p.dias[k % p.dias.length] ?? 0
      const data = somarDias(inicio, dia)
      if (data > hoje) continue
      const modelo = p.treinos[contador % p.treinos.length] ?? p.treinos[0]!
      contador++
      const evolucao = Math.min(semana, p.plateauApos ?? SEMANAS_DE_HISTORICO)
      const exercicios: ExercicioDoTreino[] = modelo.exercicios.map((e) => {
        const kg = arredondar(e.kgInicial + e.passoSemanal * evolucao, 0.5)
        return {
          chave: e.chave,
          nome: e.nome,
          series: e.reps.map((reps, i) => ({ reps: Math.max(5, reps - (sorte() < 0.15 && i === 2 ? 1 : 0)), kg })),
        }
      })
      treinos.push({ data, nome: modelo.nome, duracaoMin: Math.round(48 + sorte() * 14), exercicios })
    }
  }
  const diasDeTreino = new Set(treinos.map((t) => t.data))

  // Sono, bem-estar e comida: últimos 30 dias (comida: 14)
  const sono: SonoDemo[] = []
  const bemEstar: BemEstarDemo[] = []
  const comida: ComidaDemo[] = []
  for (let atras = 29; atras >= 0; atras--) {
    const data = somarDias(hoje, -atras)
    const horas = arredondar(limitar(p.sono.media + (sorte() - 0.5) * 2 * p.sono.variacao, 4.5, 9.5), 0.25)
    sono.push({ data, horas, qualidade: Math.round(limitar(1 + (horas - 4.5) / 1.1, 1, 5)) })
    const treinou = diasDeTreino.has(data) ? 0.4 : 0
    const bonusSono = horas >= 7 ? 0.4 : horas < 6 ? -0.5 : 0
    bemEstar.push({
      data,
      energia: Math.round(limitar(p.animo + treinou + bonusSono + (sorte() - 0.5) * 1.6, 1, 5)),
      humor: Math.round(limitar(p.animo + treinou * 0.5 + bonusSono * 0.6 + (sorte() - 0.5) * 1.6, 1, 5)),
    })
    if (atras < 14) {
      comida.push({
        data,
        kcal: Math.round(p.comida.kcalMedia * (0.92 + sorte() * 0.16)),
        proteina: Math.round(p.comida.protMedia * (0.9 + sorte() * 0.2)),
      })
    }
  }

  // Peso: uma pesagem por semana
  const peso: PesoDemo[] = []
  for (let semana = 0; semana < SEMANAS_DE_HISTORICO; semana++) {
    const data = somarDias(segundaDeHoje, -7 * (SEMANAS_DE_HISTORICO - 1 - semana) + 6)
    if (data > hoje) continue
    peso.push({ data, kg: Math.round((p.peso.inicial + p.peso.deltaSemanal * semana + (sorte() - 0.5) * 0.6) * 10) / 10 })
  }

  return {
    id: p.id,
    nome: p.nome,
    idade: p.idade,
    objetivo: p.objetivo,
    nivel: p.nivel,
    metaSemanal: p.metaSemanal,
    foco: p.foco,
    treinos,
    sono,
    peso,
    bemEstar,
    comida,
    metasComida: { kcal: p.comida.kcalMeta, proteina: p.comida.protMeta },
  }
}

/** Os alunos fictícios da demonstração, com o histórico a acabar em `hoje` (AAAA-MM-DD). */
export function gerarAlunosDemo(hoje: string): AlunoDemo[] {
  return PERFIS.map((p) => gerarAluno(p, hoje))
}
