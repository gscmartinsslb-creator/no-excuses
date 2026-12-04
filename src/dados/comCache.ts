import { ERRO_SEM_LIGACAO } from '../auth/erros'
import type { Dados } from './contexto'
import type { Resultado } from './tipos'

/*
 * Uso sem internet: cada leitura que corre bem fica guardada no telemóvel. Se mais tarde a ligação falhar,
 * mostra-se a última leitura guardada (e a app avisa que são dados guardados). Só se usa a cache quando o
 * erro é mesmo de ligação: qualquer outro erro (permissões, servidor) aparece como sempre, nunca dados antigos.
 * Escritas (registar séries, comida, etc.) nunca usam cache: sem internet, falham com a mensagem de sempre.
 */

const PREFIXO = 'ne-cache-v1:'

export type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

/** Apaga tudo o que a cache guardou (ao terminar a sessão: num telemóvel partilhado, os dados não ficam). */
export function limparCache(armazem: Armazem): void {
  const chaves: string[] = []
  for (let i = 0; i < armazem.length; i++) {
    const chave = armazem.key(i)
    if (chave?.startsWith(PREFIXO)) chaves.push(chave)
  }
  chaves.forEach((c) => armazem.removeItem(c))
}

type Opcoes = {
  armazem: Armazem
  /** Quem é (cada pessoa tem a sua cache). */
  utilizador: string
  /** Avisa a app: true = a mostrar dados guardados; false = a ler da internet. */
  aoMudarLigacao: (offline: boolean) => void
}

export function comCache(base: Dados, { armazem, utilizador, aoMudarLigacao }: Opcoes): Dados {
  function ler(chave: string): { valor: unknown } | null {
    try {
      const texto = armazem.getItem(chave)
      if (texto === null) return null
      const lido: unknown = JSON.parse(texto)
      return typeof lido === 'object' && lido !== null && 'valor' in lido ? (lido as { valor: unknown }) : null
    } catch {
      return null
    }
  }

  function guardar(chave: string, valor: unknown): void {
    try {
      armazem.setItem(chave, JSON.stringify({ valor }))
    } catch {
      // Sem espaço ou sem permissão: a app funciona na mesma, só não fica guardado.
    }
  }

  function envolver<A extends unknown[], T>(nome: string, leitura: (...args: A) => Promise<Resultado<T>>) {
    return async (...args: A): Promise<Resultado<T>> => {
      const chave = `${PREFIXO}${utilizador}:${nome}:${JSON.stringify(args)}`
      // O telemóvel já sabe que está sem rede: usa a cópia logo (o Supabase ainda tentava várias vezes, ~7 s por leitura).
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const guardado = ler(chave)
        if (guardado) {
          aoMudarLigacao(true)
          return { ok: true, valor: guardado.valor as T }
        }
      }
      const resultado = await leitura(...args)
      if (resultado.ok) {
        guardar(chave, resultado.valor)
        aoMudarLigacao(false)
        return resultado
      }
      if (resultado.erro === ERRO_SEM_LIGACAO) {
        const guardado = ler(chave)
        if (guardado) {
          aoMudarLigacao(true)
          return { ok: true, valor: guardado.valor as T }
        }
      }
      return resultado
    }
  }

  return {
    ...base,
    carregarPerfil: envolver('perfil', base.carregarPerfil),
    carregarPlanoAtivo: envolver('plano', base.carregarPlanoAtivo),
    carregarTreinos: envolver('treinos', base.carregarTreinos),
    carregarSeriesDoDia: envolver('series-do-dia', base.carregarSeriesDoDia),
    carregarHistorico: envolver('historico', base.carregarHistorico),
    carregarHistoricoDeCargas: envolver('cargas', base.carregarHistoricoDeCargas),
    carregarPausas: envolver('pausas', base.carregarPausas),
    carregarMetasDoPlano: envolver('metas', base.carregarMetasDoPlano),
    carregarBaseDasMetas: envolver('base-metas', base.carregarBaseDasMetas),
    carregarMetas: envolver('metas', base.carregarMetas),
    carregarComida: envolver('comida', base.carregarComida),
    carregarComidaRecente: envolver('comida-recente', base.carregarComidaRecente),
    carregarFavoritos: envolver('favoritos', base.carregarFavoritos),
    carregarLembretes: envolver('lembretes', base.carregarLembretes),
  }
}
