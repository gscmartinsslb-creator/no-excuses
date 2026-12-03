import { useRef, useState } from 'react'
import { useAuth } from '../auth/contexto'
import { Campo } from '../auth/Campo'
import { useDados } from '../dados/contexto'
import { pushDoBrowser } from '../lembretes/push'
import { treinosEmCsv } from '../privacidade/csv'
import { PoliticaDePrivacidade } from '../privacidade/PoliticaDePrivacidade'

/** A palavra que a pessoa escreve para confirmar que quer mesmo apagar a conta. */
export const PALAVRA_DE_CONFIRMACAO = 'APAGAR'

type Pedido = 'corpo' | 'bemestar' | 'amigos' | 'conta' | null

/** Os direitos RGPD: ver a política, descarregar os dados, apagar os dados do corpo e apagar a conta. */
export function PrivacidadeEDados() {
  const dados = useDados()
  const { sair } = useAuth()
  const [pedido, setPedido] = useState<Pedido>(null)
  const [palavra, setPalavra] = useState('')
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [aTrabalhar, setATrabalhar] = useState(false)
  const emCurso = useRef(false)

  async function fazer(acao: () => Promise<void>) {
    if (emCurso.current) return
    emCurso.current = true
    setATrabalhar(true)
    setMensagem(null)
    try {
      await acao()
    } catch {
      setMensagem({ tipo: 'erro', texto: 'Algo correu mal. Tenta outra vez dentro de instantes.' })
    } finally {
      emCurso.current = false
      setATrabalhar(false)
    }
  }

  const descarregar = () =>
    fazer(async () => {
      const r = await dados.exportarDados()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      const url = URL.createObjectURL(new Blob([r.valor], { type: 'application/json' }))
      const ligacao = document.createElement('a')
      ligacao.href = url
      ligacao.download = 'no-excuses-os-meus-dados.json'
      ligacao.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setMensagem({ tipo: 'ok', texto: 'Os teus dados foram descarregados.' })
    })

  const descarregarCsv = () =>
    fazer(async () => {
      const r = await dados.exportarDados()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      const url = URL.createObjectURL(new Blob([treinosEmCsv(r.valor)], { type: 'text/csv;charset=utf-8' }))
      const ligacao = document.createElement('a')
      ligacao.href = url
      ligacao.download = 'no-excuses-os-meus-treinos.csv'
      ligacao.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setMensagem({ tipo: 'ok', texto: 'Os teus treinos foram descarregados (abre no Excel ou numa folha de cálculo).' })
    })

  const apagarCorpo = () =>
    fazer(async () => {
      const r = await dados.apagarDadosDoCorpo()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      setPedido(null)
      setMensagem({ tipo: 'ok', texto: 'Apagámos a tua idade, altura, peso e sexo, e os registos de peso e cintura. As metas de nutrição que já definiste mantêm-se.' })
    })

  const retirarBemEstar = () =>
    fazer(async () => {
      const r = await dados.retirarBemEstar()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      setPedido(null)
      setMensagem({ tipo: 'ok', texto: 'Retirámos o consentimento e apagámos o teu sono, peso e medidas e diário.' })
    })

  const retirarAmigos = () =>
    fazer(async () => {
      const r = await dados.retirarSocial()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      setPedido(null)
      setMensagem({ tipo: 'ok', texto: 'Retirámos a partilha com amigos e apagámos o teu código, as amizades e os desafios que criaste.' })
    })

  const apagarConta = () =>
    fazer(async () => {
      if (palavra.trim().toUpperCase() !== PALAVRA_DE_CONFIRMACAO) return
      // Primeiro este telemóvel deixa de receber lembretes (depois de a conta ir, já não conseguia avisar o servidor).
      const limpeza = (async () => {
        const endpoint = pushDoBrowser.suportado() ? await pushDoBrowser.cancelar() : null
        if (endpoint) await dados.removerSubscricao(endpoint)
      })().catch(() => {})
      await Promise.race([limpeza, new Promise((resolver) => setTimeout(resolver, 3000))])
      const r = await dados.apagarConta()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      await sair().catch(() => {}) // a sessão já não existe no servidor: só limpa o telemóvel
    })

  return (
    <section aria-labelledby="titulo-privacidade" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-privacidade">
        Privacidade e dados
      </h2>
      <div className="card account-card">
        <details>
          <summary>Política de privacidade</summary>
          <PoliticaDePrivacidade />
        </details>

        <button type="button" className="btn" onClick={() => void descarregar()} disabled={aTrabalhar}>
          Descarregar os meus dados
        </button>

        <button type="button" className="btn" onClick={() => void descarregarCsv()} disabled={aTrabalhar}>
          Descarregar os meus treinos (CSV)
        </button>

        {pedido === 'corpo' ? (
          <div role="group" aria-label="Confirmar apagar dados do corpo">
            <p>Vamos apagar a tua idade, altura, peso e sexo, e os registos de peso e cintura do Bem-estar. Isto não se pode desfazer.</p>
            <div className="form-acoes">
              <button type="button" className="btn btn--danger" onClick={() => void apagarCorpo()} disabled={aTrabalhar}>
                Sim, apagar dados do corpo
              </button>
              <button type="button" className="btn" onClick={() => setPedido(null)} disabled={aTrabalhar}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setPedido('corpo')} disabled={aTrabalhar}>
            Apagar dados do corpo
          </button>
        )}

        {pedido === 'bemestar' ? (
          <div role="group" aria-label="Confirmar retirar o consentimento do bem-estar">
            <p>
              Vamos retirar o consentimento e apagar TODO o teu sono, peso e medidas e diário. Isto não se pode desfazer.
            </p>
            <div className="form-acoes">
              <button type="button" className="btn btn--danger" onClick={() => void retirarBemEstar()} disabled={aTrabalhar}>
                Sim, retirar e apagar
              </button>
              <button type="button" className="btn" onClick={() => setPedido(null)} disabled={aTrabalhar}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setPedido('bemestar')} disabled={aTrabalhar}>
            Retirar consentimento do bem-estar
          </button>
        )}

        {pedido === 'amigos' ? (
          <div role="group" aria-label="Confirmar retirar a partilha com amigos">
            <p>
              Vamos apagar o teu código de amigo, as tuas amizades e os desafios que criaste, e sair dos desafios dos outros. Isto não se pode desfazer.
            </p>
            <div className="form-acoes">
              <button type="button" className="btn btn--danger" onClick={() => void retirarAmigos()} disabled={aTrabalhar}>
                Sim, retirar e apagar
              </button>
              <button type="button" className="btn" onClick={() => setPedido(null)} disabled={aTrabalhar}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setPedido('amigos')} disabled={aTrabalhar}>
            Retirar partilha com amigos
          </button>
        )}

        {pedido === 'conta' ? (
          <div role="group" aria-label="Confirmar apagar a conta">
            <p>
              Vamos apagar a conta e TUDO o que está nela: plano, treinos, séries, comida, bem-estar (sono, peso e diário), amigos e desafios e lembretes. Não há volta a dar.
              Se quiseres guardar uma cópia, descarrega primeiro os teus dados.
            </p>
            <Campo
              id="apagar-conta-palavra"
              etiqueta={`Para confirmar, escreve ${PALAVRA_DE_CONFIRMACAO}`}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              value={palavra}
              onChange={(e) => setPalavra(e.target.value)}
            />
            <div className="form-acoes">
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void apagarConta()}
                disabled={aTrabalhar || palavra.trim().toUpperCase() !== PALAVRA_DE_CONFIRMACAO}
              >
                Apagar a minha conta
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPedido(null)
                  setPalavra('')
                }}
                disabled={aTrabalhar}
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn--ghost" onClick={() => setPedido('conta')} disabled={aTrabalhar}>
            Apagar a minha conta
          </button>
        )}

        {mensagem ? (
          <p className={mensagem.tipo === 'erro' ? 'alert alert--error' : 'muted'} role={mensagem.tipo === 'erro' ? 'alert' : 'status'}>
            {mensagem.texto}
          </p>
        ) : null}
      </div>
    </section>
  )
}
