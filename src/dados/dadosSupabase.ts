import type { SupabaseClient } from '@supabase/supabase-js'
import { traduzirErro } from '../auth/erros'
import { supabase } from '../lib/supabase'
import type { Dados } from './contexto'
import { perfilDeLinha, perfilParaRpc, planoDeLinha, planoParaRpc } from './mapeamento'

const SELECAO_PLANO =
  'days_per_week, plan_days(position, weekday, name, focus, plan_exercises(position, exercise_key, sets, reps_min, reps_max, rest_seconds))'

/** A ligação real à base de dados. O cliente é injetável para se poder testar. */
export function criarDadosSupabase(cliente: SupabaseClient = supabase): Dados {
  return {
    async carregarPerfil() {
      try {
        const { data, error } = await cliente
          .from('profiles')
          .select('display_name, onboarding_completed_at')
          .maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: perfilDeLinha(data) }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },

    async carregarPlanoAtivo() {
      try {
        const { data, error } = await cliente.from('plans').select(SELECAO_PLANO).eq('is_active', true).maybeSingle()
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: data ? planoDeLinha(data) : null }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },

    async guardarOnboarding(respostas, plano) {
      try {
        const { error } = await cliente.rpc('save_onboarding', {
          p_profile: perfilParaRpc(respostas),
          p_plan: planoParaRpc(plano),
        })
        if (error) return { ok: false, erro: traduzirErro(error) }
        return { ok: true, valor: null }
      } catch (erro) {
        return { ok: false, erro: traduzirErro(erro) }
      }
    },
  }
}

export const dadosSupabase: Dados = criarDadosSupabase()
