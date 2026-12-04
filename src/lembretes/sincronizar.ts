import { useEffect } from 'react'
import { useDados, type Dados } from '../dados/contexto'
import { pushDoBrowser, type PushApi } from './push'

export type ResultadoSincronizar = 'sem-lembretes' | 'sincronizado' | 'falhou'

/**
 * Volta a dizer ao servidor que este telemóvel quer lembretes.
 *
 * Porquê: o telemóvel pode continuar inscrito enquanto o servidor já o esqueceu (por exemplo, se o serviço de
 * notificações o deu como expirado). O ecrã mostrava «ativos» e nunca chegava nada. Guardar é idempotente
 * (a base de dados atualiza a linha que já existe), por isso pode correr sempre que a app abre.
 * Nunca pede permissão nem cria uma inscrição nova: só repete o que a pessoa já ativou.
 */
export async function sincronizarSubscricao(
  push: PushApi,
  guardar: Dados['guardarSubscricao'],
): Promise<ResultadoSincronizar> {
  try {
    if (!push.suportado() || push.permissao() !== 'granted') return 'sem-lembretes'
    const sub = await push.subscricaoAtual()
    if (!sub) return 'sem-lembretes'
    const resultado = await guardar(sub)
    return resultado.ok ? 'sincronizado' : 'falhou'
  } catch {
    return 'falhou'
  }
}

/** Corre a sincronização uma vez, quando a app abre com sessão. Falhas são silenciosas (tenta na próxima vez). */
export function useSincronizarLembretes(push: PushApi = pushDoBrowser) {
  const dados = useDados()
  useEffect(() => {
    void sincronizarSubscricao(push, dados.guardarSubscricao)
  }, [dados, push])
}
