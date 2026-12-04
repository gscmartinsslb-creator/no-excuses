import type { Acesso, RegistoCorpo, RegistoDiario, RegistoSono } from '../bemestar/tipos'
import type { Amigo, Desafio, EstadoSocial, PedidoDeAmizade, RespostaAoPedido } from '../amigos/tipos'
import { RESPOSTAS_AO_PEDIDO } from '../amigos/tipos'
import { dataIsoLisboa, eDataIso } from '../lib/datas'
import type {
  NotaDeExercicio,
  PontoHistorico,
  SerieRegistada,
  SeriesDoMusculo,
  TreinoRegistado,
  UltimaNota,
} from '../progresso/tipos'
import {
  DIAS_POR_SEMANA,
  DURACOES,
  EQUIPAMENTOS,
  GRUPOS,
  NIVEIS,
  OBJETIVOS,
  type DiaPlano,
  type ExercicioPlano,
  type ExercicioProprio,
  type Grupo,
  type NovoExercicioProprio,
  type Plano,
} from '../plano/tipos'
import { DEITAR_POR_OMISSAO, type ConfigDeitar, type ConfigLembretes, type ResultadoDoTeste } from '../lembretes/tipos'
import { REFEICOES, type AlimentoRegistado, type BaseDasMetas, type MetasDiarias, type NovoAlimento, type Refeicao } from '../nutricao/tipos'
import type { PerfilResumo, RespostasGuardadas, RespostasOnboarding } from './tipos'

/*
 * Conversões entre o que o site usa (português, camelCase) e o que a base de dados usa
 * (snake_case). São funções puras para poderem ser testadas sem falar com o servidor.
 */

type Json = Record<string, unknown>

function eObjeto(valor: unknown): valor is Json {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function numero(valor: unknown, campo: string): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) {
    throw new Error(`Resposta inesperada do servidor: "${campo}" não é um número.`)
  }
  return valor
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string') {
    throw new Error(`Resposta inesperada do servidor: "${campo}" não é texto.`)
  }
  return valor
}

function lista(valor: unknown, campo: string): unknown[] {
  if (!Array.isArray(valor)) {
    throw new Error(`Resposta inesperada do servidor: "${campo}" não é uma lista.`)
  }
  return valor
}

// ---------------------------------------------------------------------------
// Site -> base de dados
// ---------------------------------------------------------------------------

export function perfilParaRpc(r: RespostasOnboarding): Json {
  const base: Json = {
    goal: r.objetivo,
    level: r.nivel,
    days_per_week: r.diasPorSemana,
    equipment: r.equipamento,
    session_minutes: r.duracaoMin,
    body_consent: r.corpo !== null,
  }
  if (r.corpo) {
    base.age = r.corpo.idade
    base.height_cm = r.corpo.alturaCm
    base.weight_kg = r.corpo.pesoKg
    base.sex = r.corpo.sexo
  }
  return base
}

export function planoParaRpc(plano: Plano): Json {
  return {
    days: plano.dias.map((dia) => ({
      position: dia.posicao,
      weekday: dia.diaSemana,
      name: dia.nome,
      focus: dia.foco,
      exercises: dia.exercicios.map((e, indice) => ({
        position: indice + 1,
        exercise_key: e.exercicioKey,
        sets: e.series,
        reps_min: e.repsMin,
        reps_max: e.repsMax,
        rest_seconds: e.descansoSeg,
      })),
    })),
  }
}

// ---------------------------------------------------------------------------
// Base de dados -> site (com validação: nunca confiar cegamente no que chega)
// ---------------------------------------------------------------------------

export function perfilDeLinha(linha: unknown): PerfilResumo {
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: perfil em falta.')
  const nome = linha.display_name
  const concluido = linha.onboarding_completed_at
  const criado = new Date(texto(linha.created_at, 'created_at'))
  if (Number.isNaN(criado.getTime())) {
    throw new Error('Resposta inesperada do servidor: "created_at" não é uma data.')
  }
  return {
    nome: typeof nome === 'string' && nome.trim() !== '' ? nome : null,
    onboardingConcluido: typeof concluido === 'string' && concluido !== '',
    inicio: dataIsoLisboa(criado),
  }
}

/** O Postgres devolve "numeric" como número ou como texto ("62.50"), conforme o caminho. */
function numeroFlex(valor: unknown, campo: string): number {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw new Error(`Resposta inesperada do servidor: "${campo}" não é um número.`)
  }
  return n
}

function dataDoServidor(valor: unknown, campo: string): string {
  const d = texto(valor, campo)
  if (!eDataIso(d)) throw new Error(`Resposta inesperada do servidor: "${campo}" não é uma data.`)
  return d
}

export function treinosDeLinhas(linhas: unknown): TreinoRegistado[] {
  return lista(linhas, 'treinos').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: treino inválido.')
    const plano = linha.plan_day
    return {
      data: dataDoServidor(linha.workout_date, 'workout_date'),
      planoDia: typeof plano === 'string' && plano !== '' ? plano : null,
      exercicios: numero(linha.exercises, 'exercises'),
      series: numero(linha.sets, 'sets'),
    }
  })
}

export function seriesDeLinhas(linhas: unknown): SerieRegistada[] {
  return lista(linhas, 'séries').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: série inválida.')
    return {
      exercicioKey: texto(linha.exercise_key, 'exercise_key'),
      numero: numero(linha.set_number, 'set_number'),
      reps: numero(linha.reps, 'reps'),
      pesoKg: numeroFlex(linha.weight_kg, 'weight_kg'),
    }
  })
}

export function historicoDeLinhas(linhas: unknown): PontoHistorico[] {
  return lista(linhas, 'histórico').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: histórico inválido.')
    return {
      exercicioKey: texto(linha.exercise_key, 'exercise_key'),
      data: dataDoServidor(linha.workout_date, 'workout_date'),
      pesoKg: numeroFlex(linha.best_weight, 'best_weight'),
      reps: numero(linha.best_reps, 'best_reps'),
    }
  })
}

/** Os identificadores das frases favoritas ("q1", "q2"…), sem repetições. */
export function favoritosDeLinhas(linhas: unknown): string[] {
  const ids = lista(linhas, 'favoritos').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: favorito inválido.')
    const id = texto(linha.quote_id, 'quote_id')
    if (!/^q[0-9]{1,4}$/.test(id)) throw new Error('Resposta inesperada do servidor: frase favorita inválida.')
    return id
  })
  return [...new Set(ids)]
}

/** A chave de um exercício no plano: a da biblioteca, ou "u:<id>" se for um exercício próprio. */
function chaveDoExercicio(linha: Json): string {
  if (typeof linha.exercise_key === 'string') return linha.exercise_key
  if (typeof linha.user_exercise_id === 'string') return `u:${linha.user_exercise_id}`
  throw new Error('Resposta inesperada do servidor: exercício sem identificação.')
}

function exercicioDeLinha(linha: unknown): { posicao: number; exercicio: ExercicioPlano } {
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: exercício inválido.')
  return {
    posicao: numero(linha.position, 'position'),
    exercicio: {
      ...(typeof linha.id === 'string' ? { id: linha.id } : {}),
      exercicioKey: chaveDoExercicio(linha),
      series: numero(linha.sets, 'sets'),
      repsMin: numero(linha.reps_min, 'reps_min'),
      repsMax: numero(linha.reps_max, 'reps_max'),
      descansoSeg: numero(linha.rest_seconds, 'rest_seconds'),
    },
  }
}

function diaDeLinha(linha: unknown): DiaPlano {
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: dia inválido.')
  const exercicios = lista(linha.plan_exercises, 'plan_exercises')
    .map(exercicioDeLinha)
    .sort((a, b) => a.posicao - b.posicao)
    .map((x) => x.exercicio)
  return {
    ...(typeof linha.id === 'string' ? { id: linha.id } : {}),
    posicao: numero(linha.position, 'position'),
    diaSemana: numero(linha.weekday, 'weekday'),
    nome: texto(linha.name, 'name'),
    foco: texto(linha.focus, 'focus'),
    exercicios,
  }
}

/** Converte a linha do plano ativo (com dias e exercícios aninhados) num Plano. */
export function planoDeLinha(linha: unknown, proprios: Readonly<Record<string, ExercicioProprio>> = {}): Plano {
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: plano em falta.')
  const dias = lista(linha.plan_days, 'plan_days')
    .map(diaDeLinha)
    .sort((a, b) => a.posicao - b.posicao)
  return {
    diasPorSemana: numero(linha.days_per_week, 'days_per_week'),
    dias,
    ...(Object.keys(proprios).length > 0 ? { proprios } : {}),
  }
}

/** As chaves "u:<id>" dos exercícios próprios que aparecem num plano (para ir buscar os seus dados). */
export function chavesProprias(plano: Plano): string[] {
  return [...new Set(plano.dias.flatMap((d) => d.exercicios.map((e) => e.exercicioKey)).filter((k) => k.startsWith('u:')))]
}

const GRUPOS_VALIDOS: readonly string[] = GRUPOS

/** Converte as linhas de user_exercises num mapa por chave ("u:<id>"). */
export function exerciciosProprios(linhas: unknown): Record<string, ExercicioProprio> {
  const resultado: Record<string, ExercicioProprio> = {}
  for (const linha of lista(linhas, 'exercícios próprios')) {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: exercício próprio inválido.')
    const grupo = texto(linha.muscle_group, 'muscle_group')
    if (!GRUPOS_VALIDOS.includes(grupo)) {
      throw new Error(`Resposta inesperada do servidor: grupo muscular desconhecido "${grupo}".`)
    }
    resultado[`u:${texto(linha.id, 'id')}`] = {
      nome: texto(linha.name, 'name'),
      grupo: grupo as Grupo,
      tempo: linha.is_timed === true,
    }
  }
  return resultado
}

export function exercicioProprioParaRpc(diaId: string, v: NovoExercicioProprio): Json {
  return {
    p_plan_day_id: diaId,
    p_name: v.nome,
    p_group: v.grupo,
    p_timed: v.tempo,
    p_sets: v.series,
    p_reps_min: v.repsMin,
    p_reps_max: v.repsMax,
    p_rest: v.descansoSeg,
    // O vídeo já não existe no site; a coluna da base de dados fica sem uso.
    p_video: null,
  }
}

// ---------------------------------------------------------------------------
// Nutrição
// ---------------------------------------------------------------------------

const OBJETIVOS_CONHECIDOS = ['musculo', 'perder-gordura', 'forca', 'saude'] as const
type ObjetivoConhecido = (typeof OBJETIVOS_CONHECIDOS)[number]

/** As respostas guardadas do questionário (para começar «Mudar o meu plano» com elas). */
export function respostasDeLinha(linha: unknown): RespostasGuardadas | null {
  if (linha === null) return null
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: perfil inválido.')
  if (linha.goal === null || linha.goal === undefined) return null
  const uma = <T extends string | number>(valor: unknown, opcoes: readonly T[], campo: string): T => {
    if (!(opcoes as readonly unknown[]).includes(valor)) throw new Error(`Resposta inesperada do servidor: ${campo} inválido.`)
    return valor as T
  }
  const { corpo } = baseDasMetasDeLinha(linha)
  return {
    objetivo: uma(linha.goal, OBJETIVOS, 'goal'),
    nivel: uma(linha.level, NIVEIS, 'level'),
    diasPorSemana: uma(linha.days_per_week, DIAS_POR_SEMANA, 'days_per_week'),
    equipamento: uma(linha.equipment, EQUIPAMENTOS, 'equipment'),
    duracaoMin: uma(linha.session_minutes, DURACOES, 'session_minutes'),
    corpo,
  }
}

/** Os dados do perfil de que as metas precisam. O corpo só existe se os 4 campos foram dados (com consentimento). */
export function baseDasMetasDeLinha(linha: unknown): BaseDasMetas {
  if (linha === null) return { objetivo: null, corpo: null }
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: perfil inválido.')

  let objetivo: ObjetivoConhecido | null = null
  if (linha.goal !== null && linha.goal !== undefined) {
    const g = texto(linha.goal, 'goal')
    if (!(OBJETIVOS_CONHECIDOS as readonly string[]).includes(g)) {
      throw new Error('Resposta inesperada do servidor: objetivo desconhecido.')
    }
    objetivo = g as ObjetivoConhecido
  }

  const campos = [linha.age, linha.height_cm, linha.weight_kg, linha.sex]
  if (campos.some((c) => c === null || c === undefined)) return { objetivo, corpo: null }
  const sexo = texto(linha.sex, 'sex')
  if (sexo !== 'masculino' && sexo !== 'feminino') throw new Error('Resposta inesperada do servidor: sexo inválido.')
  return {
    objetivo,
    corpo: {
      idade: numero(linha.age, 'age'),
      alturaCm: numero(linha.height_cm, 'height_cm'),
      pesoKg: numeroFlex(linha.weight_kg, 'weight_kg'),
      sexo,
    },
  }
}

/** null = a pessoa ainda não definiu metas. */
export function metasDeLinha(linha: unknown): MetasDiarias | null {
  if (linha === null || linha === undefined) return null
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: metas inválidas.')
  return { calorias: numero(linha.calories, 'calories'), proteinaG: numero(linha.protein_g, 'protein_g') }
}

export function comidaDeLinhas(linhas: unknown): AlimentoRegistado[] {
  return lista(linhas, 'comida').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: alimento inválido.')
    const refeicao = texto(linha.meal, 'meal')
    if (!(REFEICOES as readonly string[]).includes(refeicao)) {
      throw new Error('Resposta inesperada do servidor: refeição desconhecida.')
    }
    return {
      id: texto(linha.id, 'id'),
      data: dataDoServidor(linha.log_date, 'log_date'),
      refeicao: refeicao as Refeicao,
      nome: texto(linha.name, 'name'),
      gramas: linha.grams === null || linha.grams === undefined ? null : numeroFlex(linha.grams, 'grams'),
      calorias: numero(linha.calories, 'calories'),
      proteinaG: numeroFlex(linha.protein_g, 'protein_g'),
    }
  })
}

export function comidaParaRpc(data: string, alimento: NovoAlimento): Json {
  return {
    p_date: data,
    p_meal: alimento.refeicao,
    p_name: alimento.nome,
    p_grams: alimento.gramas,
    p_calories: alimento.calorias,
    p_protein: alimento.proteinaG,
  }
}

// ---------------------------------------------------------------------------
// Lembretes
// ---------------------------------------------------------------------------

/** null = a pessoa ainda não escolheu. */
export function lembretesDeLinha(linha: unknown): ConfigLembretes | null {
  if (linha === null || linha === undefined) return null
  if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: lembretes inválidos.')
  if (typeof linha.training !== 'boolean' || typeof linha.at_risk !== 'boolean') {
    throw new Error('Resposta inesperada do servidor: lembretes inválidos.')
  }
  const minutos = numero(linha.minute_of_day, 'minute_of_day')
  if (!Number.isInteger(minutos) || minutos < 0 || minutos > 1439 || minutos % 15 !== 0) {
    throw new Error('Resposta inesperada do servidor: hora do lembrete inválida.')
  }
  return { treino: linha.training, emRisco: linha.at_risk, minutos }
}

/** A chave pública das notificações (base64url, ~87 caracteres). */
export function chavePushDeResposta(resposta: unknown): string {
  const chave = eObjeto(resposta) ? resposta.chave : undefined
  if (typeof chave !== 'string' || !/^[A-Za-z0-9_-]{60,120}$/.test(chave)) {
    throw new Error('Resposta inesperada do servidor: chave das notificações inválida.')
  }
  return chave
}

/** Sem linha de definições, vale o lembrete de deitar por omissão (desligado). */
export function deitarDeLinha(linha: unknown): ConfigDeitar {
  if (linha === null || linha === undefined) return { ...DEITAR_POR_OMISSAO }
  if (!eObjeto(linha) || typeof linha.bedtime !== 'boolean') {
    throw new Error('Resposta inesperada do servidor: lembrete de deitar inválido.')
  }
  const minutos = numero(linha.bedtime_minute, 'bedtime_minute')
  if (!Number.isInteger(minutos) || minutos < 0 || minutos > 1439 || minutos % 15 !== 0) {
    throw new Error('Resposta inesperada do servidor: hora de deitar inválida.')
  }
  return { ativo: linha.bedtime, minutos }
}

export function resultadoDoTesteDeResposta(resposta: unknown): ResultadoDoTeste {
  if (!eObjeto(resposta)) throw new Error('Resposta inesperada do servidor: teste inválido.')
  return {
    enviadas: numero(resposta.enviadas, 'enviadas'),
    removidas: numero(resposta.removidas, 'removidas'),
    falhadas: numero(resposta.falhadas, 'falhadas'),
  }
}

// ---------------------------------------------------------------------------
// Bem-estar: acesso (teste grátis), sono, corpo e diário
// ---------------------------------------------------------------------------

export function acessoDeResposta(resposta: unknown): Acesso {
  if (!eObjeto(resposta)) throw new Error('Resposta inesperada do servidor: acesso inválido.')
  const testeAte = texto(resposta.trial_ends_at, 'trial_ends_at')
  if (Number.isNaN(Date.parse(testeAte))) throw new Error('Resposta inesperada do servidor: fim do teste inválido.')
  if (
    typeof resposta.paywall_active !== 'boolean' ||
    typeof resposta.has_access !== 'boolean' ||
    typeof resposta.wellbeing_consent !== 'boolean'
  ) {
    throw new Error('Resposta inesperada do servidor: acesso inválido.')
  }
  return {
    testeAte,
    paywallAtivo: resposta.paywall_active,
    temAcesso: resposta.has_access,
    consentimento: resposta.wellbeing_consent,
  }
}

/** A base devolve horas como "23:00:00"; o site usa "23:00". */
function horaDoServidor(valor: unknown, campo: string): string {
  const hora = texto(valor, campo)
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(hora)) throw new Error(`Resposta inesperada do servidor: "${campo}" não é uma hora.`)
  return hora.slice(0, 5)
}

function de1a5(valor: unknown, campo: string): number {
  const n = numero(valor, campo)
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error(`Resposta inesperada do servidor: "${campo}" fora de 1 a 5.`)
  return n
}

export function sonoDeLinhas(linhas: unknown): RegistoSono[] {
  return lista(linhas, 'sono').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: registo de sono inválido.')
    return {
      data: dataDoServidor(linha.sleep_date, 'sleep_date'),
      deitou: horaDoServidor(linha.bedtime, 'bedtime'),
      acordou: horaDoServidor(linha.wake_time, 'wake_time'),
      minutos: numero(linha.minutes, 'minutes'),
      qualidade: de1a5(linha.quality, 'quality'),
    }
  })
}

export function corpoDeLinhas(linhas: unknown): RegistoCorpo[] {
  return lista(linhas, 'corpo').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: registo de corpo inválido.')
    return {
      data: dataDoServidor(linha.log_date, 'log_date'),
      pesoKg: numeroFlex(linha.weight_kg, 'weight_kg'),
      cinturaCm: linha.waist_cm === null || linha.waist_cm === undefined ? null : numeroFlex(linha.waist_cm, 'waist_cm'),
    }
  })
}

export function diarioDeLinhas(linhas: unknown): RegistoDiario[] {
  return lista(linhas, 'diario').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: registo de diário inválido.')
    return {
      data: dataDoServidor(linha.log_date, 'log_date'),
      energia: de1a5(linha.energy, 'energy'),
      humor: de1a5(linha.mood, 'mood'),
      nota: typeof linha.note === 'string' && linha.note !== '' ? linha.note : null,
    }
  })
}
export function notasDeLinhas(linhas: unknown): NotaDeExercicio[] {
  return lista(linhas, 'notas').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: nota inválida.')
    return { exercicioKey: texto(linha.exercise_key, 'exercise_key'), texto: texto(linha.note, 'note') }
  })
}

export function ultimasNotasDeLinhas(linhas: unknown): UltimaNota[] {
  return lista(linhas, 'notas').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: nota inválida.')
    return {
      exercicioKey: texto(linha.exercise_key, 'exercise_key'),
      data: dataDoServidor(linha.note_date, 'note_date'),
      texto: texto(linha.note, 'note'),
    }
  })
}

export function seriesPorMusculoDeLinhas(linhas: unknown): SeriesDoMusculo[] {
  return lista(linhas, 'séries por músculo').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: linha inválida.')
    const grupo = texto(linha.muscle_group, 'muscle_group')
    if (!GRUPOS_VALIDOS.includes(grupo)) throw new Error('Resposta inesperada do servidor: grupo muscular desconhecido.')
    return { semana: dataDoServidor(linha.week_start, 'week_start'), grupo, series: numero(linha.sets, 'sets') }
  })
}

/** As segundas-feiras das semanas pausadas. */
/** Histórico de planos (para a meta de cada semana): o dia em Lisboa em que cada plano foi criado e os seus dias. */
export function metasDeLinhas(linhas: unknown): Array<{ desde: string; dias: number }> {
  return lista(linhas, 'planos').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: plano inválido.')
    const dias = numero(linha.days_per_week, 'days_per_week')
    const criado = new Date(texto(linha.created_at, 'created_at'))
    if (Number.isNaN(criado.getTime())) throw new Error('Resposta inesperada do servidor: created_at inválido.')
    return { desde: dataIsoLisboa(criado), dias }
  })
}

export function pausasDeLinhas(linhas: unknown): string[] {
  return lista(linhas, 'pausas').map((linha) => {
    if (!eObjeto(linha)) throw new Error('Resposta inesperada do servidor: pausa inválida.')
    return dataDoServidor(linha.week_start, 'week_start')
  })
}

// ---------------------------------------------------------------------------
// Amigos e desafios (Fase 6)
// ---------------------------------------------------------------------------

function pedidosDeLista(valor: unknown, campo: string): PedidoDeAmizade[] {
  return lista(valor, campo).map((l) => {
    if (!eObjeto(l)) throw new Error(`Resposta inesperada do servidor: "${campo}" inválido.`)
    return { id: texto(l.id, `${campo}.id`), nome: texto(l.name, `${campo}.name`) }
  })
}

export function socialDeResposta(resposta: unknown): EstadoSocial {
  if (!eObjeto(resposta) || typeof resposta.consent !== 'boolean') {
    throw new Error('Resposta inesperada do servidor: estado social inválido.')
  }
  if (!resposta.consent) return { consentimento: false }
  const amigos = lista(resposta.friends, 'friends').map((l): Amigo => {
    if (!eObjeto(l)) throw new Error('Resposta inesperada do servidor: amigo inválido.')
    return {
      id: texto(l.id, 'friends.id'),
      nome: texto(l.name, 'friends.name'),
      diasNaSemana: numero(l.week_days, 'week_days'),
      diasNoMes: numero(l.month_days, 'month_days'),
      metaSemanal: l.week_goal === null || l.week_goal === undefined ? null : numero(l.week_goal, 'week_goal'),
    }
  })
  return {
    consentimento: true,
    codigo: texto(resposta.code, 'code'),
    amigos,
    recebidos: pedidosDeLista(resposta.received, 'received'),
    enviados: pedidosDeLista(resposta.sent, 'sent'),
  }
}

export function respostaAoPedidoDeTexto(valor: unknown): RespostaAoPedido {
  const t = texto(valor, 'resposta')
  const achada = RESPOSTAS_AO_PEDIDO.find((r) => r === t)
  if (!achada) throw new Error('Resposta inesperada do servidor: resposta ao pedido desconhecida.')
  return achada
}

export function desafiosDeResposta(resposta: unknown): Desafio[] {
  return lista(resposta, 'desafios').map((l): Desafio => {
    if (!eObjeto(l)) throw new Error('Resposta inesperada do servidor: desafio inválido.')
    if (typeof l.mine !== 'boolean') throw new Error('Resposta inesperada do servidor: desafio inválido.')
    const estado = l.status === 'joined' ? 'dentro' : l.status === 'invited' ? 'convidado' : null
    if (!estado) throw new Error('Resposta inesperada do servidor: estado do desafio inválido.')
    return {
      id: texto(l.id, 'id'),
      nome: texto(l.name, 'name'),
      inicio: dataDoServidor(l.start, 'start'),
      fim: dataDoServidor(l.end, 'end'),
      meu: l.mine,
      estado,
      criador: texto(l.owner_name, 'owner_name'),
      membros: lista(l.members, 'members').map((m) => {
        if (!eObjeto(m) || typeof m.me !== 'boolean') throw new Error('Resposta inesperada do servidor: membro inválido.')
        return { nome: texto(m.name, 'name'), eu: m.me, dias: numero(m.days, 'days') }
      }),
    }
  })
}
