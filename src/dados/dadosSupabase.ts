import type { SupabaseClient } from '@supabase/supabase-js'
import { ERRO_SEM_LIGACAO, traduzirErro } from '../auth/erros'
import { supabase } from '../lib/supabase'
import type { Dados } from './contexto'
import {
  acessoDeResposta,
  desafiosDeResposta,
  respostaAoPedidoDeTexto,
  socialDeResposta,
  baseDasMetasDeLinha,
  chavesProprias,
  comidaDeLinhas,
  corpoDeLinhas,
  deitarDeLinha,
  diarioDeLinhas,
  sonoDeLinhas,
  comidaParaRpc,
  metasDeLinha,
  exercicioProprioParaRpc,
  exerciciosProprios,
  favoritosDeLinhas,
  historicoDeLinhas,
  lembretesDeLinha,
  chavePushDeResposta,
  resultadoDoTesteDeResposta,
  perfilDeLinha,
  perfilParaRpc,
  planoDeLinha,
  planoParaRpc,
  notasDeLinhas,
  metasDeLinhas,
  respostasDeLinha,
  pausasDeLinhas,
  seriesDeLinhas,
  seriesPorMusculoDeLinhas,
  ultimasNotasDeLinhas,
  treinosDeLinhas,
} from './mapeamento'
import type { Resultado } from './tipos'

const SELECAO_PLANO =
  'days_per_week, plan_days(id, position, weekday, name, focus, plan_exercises(id, position, exercise_key, user_exercise_id, sets, reps_min, reps_max, rest_seconds))'

/** O limite de pontos do histórico de cada exercício (o gráfico mostra os mais recentes). */
const PONTOS_DE_HISTORICO = 12

/** Quantos registos de sono, corpo e diário se carregam (os mais recentes). */
const REGISTOS_DE_BEM_ESTAR = 60

/** Erros das funções de servidor: sem rede é sem rede; o resto é genérico (sem detalhes internos). */
function erroDaFuncao(erro: unknown): string {
  return (erro as { name?: unknown } | null)?.name === 'FunctionsFetchError' ? ERRO_SEM_LIGACAO : traduzirErro(erro)
}

/** A ligação real à base de dados. O cliente é injetável para se poder testar. */
export function criarDadosSupabase(cliente: SupabaseClient = supabase): Dados {
  /** Corre uma operação e converte qualquer erro (do servidor ou de rede) numa mensagem em português. */
  async function executar<T>(operacao: () => Promise<Resultado<T>>): Promise<Resultado<T>> {
    try {
      return await operacao()
    } catch (erro) {
      return { ok: false, erro: traduzirErro(erro) }
    }
  }

  return {
    carregarPerfil: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('profiles')
          .select('display_name, onboarding_completed_at, created_at')
          .maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: perfilDeLinha(data) }
      }),

    carregarRespostas: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('profiles')
          .select('goal, level, days_per_week, equipment, session_minutes, age, height_cm, weight_kg, sex')
          .maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: respostasDeLinha(data) }
      }),

    carregarPlanoAtivo: () =>
      executar(async () => {
        const { data, error } = await cliente.from('plans').select(SELECAO_PLANO).eq('is_active', true).maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        if (!data) return { ok: true, valor: null }

        const plano = planoDeLinha(data)
        // Só se vão buscar os exercícios próprios se o plano tiver algum.
        if (chavesProprias(plano).length === 0) return { ok: true, valor: plano }

        const proprios = await cliente.from('user_exercises').select('id, name, muscle_group, is_timed')
        if (proprios.error) return { ok: false, erro: traduzirErro(proprios.error) }
        return { ok: true, valor: planoDeLinha(data, exerciciosProprios(proprios.data)) }
      }),

    adicionarExercicioProprio: (diaId, exercicio) =>
      executar(async () => {
        const { error } = await cliente.rpc('add_custom_exercise', exercicioProprioParaRpc(diaId, exercicio))
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    adicionarExercicioDaBiblioteca: (diaId, exercicioKey, parametros) =>
      executar(async () => {
        const { error } = await cliente.rpc('add_library_exercise', {
          p_plan_day_id: diaId,
          p_exercise_key: exercicioKey,
          p_sets: parametros.series,
          p_reps_min: parametros.repsMin,
          p_reps_max: parametros.repsMax,
          p_rest: parametros.descansoSeg,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    atualizarExercicioDoPlano: (exercicioDoPlanoId, parametros) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('update_plan_exercise', {
          p_plan_exercise_id: exercicioDoPlanoId,
          p_sets: parametros.series,
          p_reps_min: parametros.repsMin,
          p_reps_max: parametros.repsMax,
          p_rest: parametros.descansoSeg,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    trocarExercicioDoPlano: (exercicioDoPlanoId, novaChave, parametros) =>
      executar(async () => {
        const { error } = await cliente.rpc('swap_plan_exercise', {
          p_plan_exercise_id: exercicioDoPlanoId,
          p_new_key: novaChave,
          p_sets: parametros.series,
          p_reps_min: parametros.repsMin,
          p_reps_max: parametros.repsMax,
          p_rest: parametros.descansoSeg,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    reordenarExerciciosDoDia: (diaId, idsPelaOrdemNova) =>
      executar(async () => {
        const { error } = await cliente.rpc('reorder_plan_exercises', { p_plan_day_id: diaId, p_ids: [...idsPelaOrdemNova] })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    removerExercicioDoPlano: (exercicioDoPlanoId) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('remove_plan_exercise', { p_plan_exercise_id: exercicioDoPlanoId })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    guardarOnboarding: (respostas, plano) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_onboarding', {
          p_profile: perfilParaRpc(respostas),
          p_plan: planoParaRpc(plano),
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarTreinos: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('workout_summary')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: treinosDeLinhas(data) }
      }),

    marcarTreino: (data, nomeDia) =>
      executar(async () => {
        const { error } = await cliente.rpc('mark_workout', { p_date: data, p_plan_day: nomeDia })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    desfazerTreino: (data) =>
      executar(async () => {
        const { data: apagado, error } = await cliente.rpc('undo_workout', { p_date: data })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: apagado === true }
      }),

    registarSerie: (data, nomeDia, serie) =>
      executar(async () => {
        const { error } = await cliente.rpc('log_set', {
          p_date: data,
          p_exercise_key: serie.exercicioKey,
          p_set_number: serie.numero,
          p_reps: serie.reps,
          p_weight_kg: serie.pesoKg,
          p_plan_day: nomeDia,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    apagarSerie: (data, exercicioKey, numero) =>
      executar(async () => {
        const { error } = await cliente.rpc('delete_set', {
          p_date: data,
          p_exercise_key: exercicioKey,
          p_set_number: numero,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarSeriesDoDia: (data) =>
      executar(async () => {
        const { data: linhas, error } = await cliente.rpc('day_logs', { p_date: data })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: seriesDeLinhas(linhas) }
      }),

    carregarHistorico: (exercicioKeys) =>
      executar(async () => {
        if (exercicioKeys.length === 0) return { ok: true, valor: [] }
        const { data: linhas, error } = await cliente.rpc('exercise_history', {
          p_keys: [...exercicioKeys],
          p_limit: PONTOS_DE_HISTORICO,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: historicoDeLinhas(linhas) }
      }),

    carregarUltimasSeries: (exercicioKeys, antesDe) =>
      executar(async () => {
        if (exercicioKeys.length === 0) return { ok: true, valor: [] }
        const { data: linhas, error } = await cliente.rpc('last_sets', { p_keys: [...exercicioKeys], p_before: antesDe })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: seriesDeLinhas(linhas) }
      }),

    carregarHistoricoDeCargas: () =>
      executar(async () => {
        const { data: linhas, error } = await cliente.rpc('weight_history')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: historicoDeLinhas(linhas) }
      }),

    carregarMetasDoPlano: () =>
      executar(async () => {
        const { data: linhas, error } = await cliente.from('plans').select('days_per_week, created_at').order('created_at')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: metasDeLinhas(linhas) }
      }),

    carregarPausas: () =>
      executar(async () => {
        const { data: linhas, error } = await cliente.rpc('my_pauses')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: pausasDeLinhas(linhas) }
      }),

    declararPausa: () =>
      executar(async () => {
        const { error } = await cliente.rpc('declare_pause')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    cancelarPausa: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('cancel_pause')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    carregarNotasDoDia: (data) =>
      executar(async () => {
        const { data: linhas, error } = await cliente.rpc('day_notes', { p_date: data })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: notasDeLinhas(linhas) }
      }),

    guardarNota: (data, exercicioKey, texto) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_exercise_note', {
          p_date: data,
          p_exercise_key: exercicioKey,
          p_note: texto,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarUltimasNotas: (exercicioKeys, antesDe) =>
      executar(async () => {
        if (exercicioKeys.length === 0) return { ok: true, valor: [] }
        const { data: linhas, error } = await cliente.rpc('last_notes', { p_keys: [...exercicioKeys], p_before: antesDe })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: ultimasNotasDeLinhas(linhas) }
      }),

    carregarSeriesPorMusculo: (semanas) =>
      executar(async () => {
        const { data: linhas, error } = await cliente.rpc('weekly_muscle_sets', { p_weeks: semanas })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: seriesPorMusculoDeLinhas(linhas) }
      }),

    carregarBaseDasMetas: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('profiles')
          .select('goal, age, height_cm, weight_kg, sex')
          .maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: baseDasMetasDeLinha(data) }
      }),

    carregarMetas: () =>
      executar(async () => {
        const { data, error } = await cliente.from('nutrition_goals').select('calories, protein_g').maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: metasDeLinha(data) }
      }),

    guardarMetas: (metas) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_nutrition_goals', {
          p_calories: metas.calorias,
          p_protein: metas.proteinaG,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarComida: (data) =>
      executar(async () => {
        const { data: linhas, error } = await cliente
          .from('food_logs')
          .select('id, log_date, meal, name, grams, calories, protein_g')
          .eq('log_date', data)
          .order('created_at', { ascending: true })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: comidaDeLinhas(linhas) }
      }),

    carregarComidaRecente: (desde) =>
      executar(async () => {
        const { data: linhas, error } = await cliente
          .from('food_logs')
          .select('id, log_date, meal, name, grams, calories, protein_g')
          .gte('log_date', desde)
          .order('created_at', { ascending: false })
          .limit(200)
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: comidaDeLinhas(linhas) }
      }),

    adicionarComida: (data, alimento) =>
      executar(async () => {
        const { error } = await cliente.rpc('add_food_log', comidaParaRpc(data, alimento))
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    apagarComida: (id) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('delete_food_log', { p_id: id })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    carregarLembretes: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('reminder_settings')
          .select('training, at_risk, minute_of_day')
          .maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: lembretesDeLinha(data) }
      }),

    guardarLembretes: (config) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_reminder_settings', {
          p_training: config.treino,
          p_at_risk: config.emRisco,
          p_minute: config.minutos,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarDeitar: () =>
      executar(async () => {
        const { data, error } = await cliente.from('reminder_settings').select('bedtime, bedtime_minute').maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: deitarDeLinha(data) }
      }),

    guardarDeitar: (config) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_bedtime_reminder', { p_enabled: config.ativo, p_minute: config.minutos })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    guardarSubscricao: (sub) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_push_subscription', {
          p_endpoint: sub.endpoint,
          p_p256dh: sub.p256dh,
          p_auth: sub.auth,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    removerSubscricao: (endpoint) =>
      executar(async () => {
        const { error } = await cliente.rpc('remove_push_subscription', { p_endpoint: endpoint })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    enviarSugestao: (sugestao) =>
      executar(async () => {
        const { error } = await cliente.functions.invoke('sugestoes', { body: sugestao })
        if (!error) return { ok: true, valor: null }
        // O servidor explica em PT o que correu mal (limite do dia, ainda não ligado…).
        const contexto = (error as { context?: unknown }).context
        if (contexto instanceof Response) {
          const corpo = (await contexto.json().catch(() => null)) as { erro?: unknown } | null
          if (typeof corpo?.erro === 'string') return { ok: false, erro: corpo.erro }
        }
        return { ok: false, erro: erroDaFuncao(error) }
      }),

    obterChavePush: () =>
      executar(async () => {
        const { data, error } = await cliente.functions.invoke('lembretes', { body: { acao: 'chave' } })
        if (error) return { ok: false, erro: erroDaFuncao(error) }
        return { ok: true, valor: chavePushDeResposta(data) }
      }),

    enviarNotificacaoDeTeste: () =>
      executar(async () => {
        const { data, error } = await cliente.functions.invoke('lembretes', { body: { acao: 'teste' } })
        if (error) return { ok: false, erro: erroDaFuncao(error) }
        return { ok: true, valor: resultadoDoTesteDeResposta(data) }
      }),

    carregarAcesso: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('my_access')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: acessoDeResposta(data) }
      }),

    darConsentimentoBemEstar: () =>
      executar(async () => {
        const { error } = await cliente.rpc('give_wellbeing_consent')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    retirarBemEstar: () =>
      executar(async () => {
        const { error } = await cliente.rpc('withdraw_wellbeing')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarSono: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('sleep_logs')
          .select('sleep_date, bedtime, wake_time, minutes, quality')
          .order('sleep_date', { ascending: false })
          .limit(REGISTOS_DE_BEM_ESTAR)
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: sonoDeLinhas(data) }
      }),

    guardarSono: (data, sono) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_sleep', {
          p_date: data,
          p_bed: sono.deitou,
          p_wake: sono.acordou,
          p_quality: sono.qualidade,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarCorpo: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('body_logs')
          .select('log_date, weight_kg, waist_cm')
          .order('log_date', { ascending: false })
          .limit(REGISTOS_DE_BEM_ESTAR)
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: corpoDeLinhas(data) }
      }),

    guardarCorpo: (data, corpo) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_body', {
          p_date: data,
          p_weight: corpo.pesoKg,
          p_waist: corpo.cinturaCm,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarDiario: () =>
      executar(async () => {
        const { data, error } = await cliente
          .from('journal_logs')
          .select('log_date, energy, mood, note')
          .order('log_date', { ascending: false })
          .limit(REGISTOS_DE_BEM_ESTAR)
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: diarioDeLinhas(data) }
      }),

    guardarDiario: (data, diario) =>
      executar(async () => {
        const { error } = await cliente.rpc('save_journal', {
          p_date: data,
          p_energy: diario.energia,
          p_mood: diario.humor,
          p_note: diario.nota,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    apagarEntradaBemEstar: (tipo, data) =>
      executar(async () => {
        const { data: apagou, error } = await cliente.rpc('delete_wellbeing_entry', { p_kind: tipo, p_date: data })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: apagou === true }
      }),

    carregarSocial: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('my_social')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: socialDeResposta(data) }
      }),

    darConsentimentoSocial: () =>
      executar(async () => {
        const { error } = await cliente.rpc('give_social_consent')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    retirarSocial: () =>
      executar(async () => {
        const { error } = await cliente.rpc('withdraw_social')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    mudarCodigoDeAmigo: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('regenerate_friend_code')
        if (error) return { ok: false, erro: traduzirErro(error) }
        if (typeof data !== 'string') throw new Error('Resposta inesperada do servidor: código inválido.')
        return { ok: true, valor: data }
      }),

    pedirAmizade: (codigo) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('request_friend', { p_code: codigo })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: respostaAoPedidoDeTexto(data) }
      }),

    responderPedidoDeAmizade: (id, aceitar) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('respond_friend_request', { p_id: id, p_accept: aceitar })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    removerAmigo: (id) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('remove_friend', { p_id: id })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    carregarDesafios: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('my_challenges')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: desafiosDeResposta(data) }
      }),

    criarDesafio: (novo) =>
      executar(async () => {
        const { error } = await cliente.rpc('create_challenge', {
          p_name: novo.nome,
          p_start: novo.inicio,
          p_end: novo.fim,
          p_friend_ids: novo.amigosIds,
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    responderDesafio: (id, aceitar) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('respond_challenge', { p_id: id, p_accept: aceitar })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    sairDoDesafio: (id) =>
      executar(async () => {
        const { data, error } = await cliente.rpc('leave_challenge', { p_id: id })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data === true }
      }),

    exportarDados: () =>
      executar(async () => {
        const { data, error } = await cliente.rpc('export_my_data')
        if (error) return { ok: false, erro: traduzirErro(error) }
        if (typeof data !== 'object' || data === null) throw new Error('Resposta inesperada do servidor: exportação inválida.')
        return { ok: true, valor: JSON.stringify(data, null, 2) }
      }),

    apagarDadosDoCorpo: () =>
      executar(async () => {
        const { error } = await cliente.rpc('delete_body_data')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    apagarConta: () =>
      executar(async () => {
        const { error } = await cliente.rpc('delete_my_account')
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    carregarFavoritos: () =>      executar(async () => {
        const { data: linhas, error } = await cliente
          .from('favorite_quotes')
          .select('quote_id')
          .order('created_at', { ascending: false })
          .limit(200)
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: favoritosDeLinhas(linhas) }
      }),

    guardarFavorito: (fraseId) =>
      executar(async () => {
        const { error } = await cliente.rpc('add_favorite_quote', { p_quote_id: fraseId })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),

    removerFavorito: (fraseId) =>
      executar(async () => {
        const { error } = await cliente.rpc('remove_favorite_quote', { p_quote_id: fraseId })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      }),
  }
}

export const dadosSupabase: Dados = criarDadosSupabase()
