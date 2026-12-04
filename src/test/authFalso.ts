import { vi } from 'vitest'
import type { Auth } from '../auth/contexto'

/** Autenticação de mentira para os testes dos ecrãs (não fala com o Supabase). */
export function authFalso(parcial: Partial<Auth> = {}): Auth {
  return {
    estado: { tipo: 'autenticado', nome: 'Guilherme', email: 'gui@exemplo.pt' },
    entrar: vi.fn<Auth['entrar']>().mockResolvedValue({ ok: true }),
    registar: vi.fn<Auth['registar']>().mockResolvedValue({ ok: true, mensagem: 'Enviámos um email.' }),
    pedirRecuperacao: vi
      .fn<Auth['pedirRecuperacao']>()
      .mockResolvedValue({ ok: true, mensagem: 'Se existir uma conta, enviámos um link.' }),
    reenviarConfirmacao: vi
      .fn<Auth['reenviarConfirmacao']>()
      .mockResolvedValue({ ok: true, mensagem: 'Enviámos outra vez o email.' }),
    definirNovaSenha: vi.fn<Auth['definirNovaSenha']>().mockResolvedValue({ ok: true }),
    sair: vi.fn<Auth['sair']>().mockResolvedValue(undefined),
    ...parcial,
  }
}
