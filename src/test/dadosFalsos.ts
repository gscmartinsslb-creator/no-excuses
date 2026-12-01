import { vi } from 'vitest'
import type { Dados } from '../dados/contexto'
import { PLANO_DE_TESTE } from './planoDeTeste'

/** Base de dados de mentira para os testes: por defeito, uma conta com o questionário já feito. */
export function dadosFalsos(parcial: Partial<Dados> = {}): Dados {
  return {
    carregarPerfil: vi
      .fn<Dados['carregarPerfil']>()
      .mockResolvedValue({ ok: true, valor: { nome: 'Guilherme', onboardingConcluido: true } }),
    carregarPlanoAtivo: vi.fn<Dados['carregarPlanoAtivo']>().mockResolvedValue({ ok: true, valor: PLANO_DE_TESTE }),
    guardarOnboarding: vi.fn<Dados['guardarOnboarding']>().mockResolvedValue({ ok: true, valor: null }),
    ...parcial,
  }
}
