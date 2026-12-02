import { useEffect, useRef, useState } from 'react'
import { Campo } from '../auth/Campo'
import { useDados } from '../dados/contexto'
import {
  DEITAR_POR_OMISSAO,
  horaParaMinutos,
  LEMBRETES_POR_OMISSAO,
  minutosParaHora,
  type ConfigDeitar,
  type ConfigLembretes,
} from '../lembretes/tipos'
import { explicarErroDePush } from '../lembretes/erros'
import { pushDoBrowser, type PushApi } from '../lembretes/push'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'pronto'; ativo: boolean; permissao: NotificationPermission }

/** Lembretes por notificação neste telemóvel: ligar, escolher quais e a que horas, testar e desligar. */
export function Lembretes({ push = pushDoBrowser }: { push?: PushApi }) {
  const dados = useDados()
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [config, setConfig] = useState<ConfigLembretes>(LEMBRETES_POR_OMISSAO)
  const [hora, setHora] = useState(minutosParaHora(LEMBRETES_POR_OMISSAO.minutos))
  const [erroHora, setErroHora] = useState<string | null>(null)
  const [deitar, setDeitar] = useState<ConfigDeitar>(DEITAR_POR_OMISSAO)
  const [horaDeitar, setHoraDeitar] = useState(minutosParaHora(DEITAR_POR_OMISSAO.minutos))
  const [erroDeitar, setErroDeitar] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [aTrabalhar, setATrabalhar] = useState(false)
  const emCurso = useRef(false)

  useEffect(() => {
    let cancelado = false
    void (async () => {
      const [lembretes, dormir, sub] = await Promise.all([
        dados.carregarLembretes(),
        dados.carregarDeitar(),
        push.suportado() ? push.subscricaoAtual().catch(() => null) : null,
      ])
      if (cancelado) return
      if (lembretes.ok && lembretes.valor) {
        setConfig(lembretes.valor)
        setHora(minutosParaHora(lembretes.valor.minutos))
      }
      if (dormir.ok) {
        setDeitar(dormir.valor)
        setHoraDeitar(minutosParaHora(dormir.valor.minutos))
      }
      setEstado({ tipo: 'pronto', ativo: sub !== null && push.permissao() === 'granted', permissao: push.suportado() ? push.permissao() : 'default' })
    })()
    return () => {
      cancelado = true
    }
  }, [dados, push])

  /** Corre uma ação de cada vez (toques repetidos não a repetem) e mostra o erro, se houver. */
  async function fazer(acao: () => Promise<void>) {
    if (emCurso.current) return
    emCurso.current = true
    setATrabalhar(true)
    setMensagem(null)
    try {
      await acao()
    } catch (erro) {
      setMensagem({ tipo: 'erro', texto: explicarErroDePush(erro) })
    } finally {
      emCurso.current = false
      setATrabalhar(false)
    }
  }

  const ativar = () =>
    fazer(async () => {
      const permissao = await push.pedirPermissao()
      if (permissao !== 'granted') {
        setEstado({ tipo: 'pronto', ativo: false, permissao })
        return setMensagem({ tipo: 'erro', texto: 'Sem a tua permissão não conseguimos enviar notificações.' })
      }
      // O "passo" no fim da mensagem diz onde falhou (ajuda a perceber a causa quando a pessoa a transmite).
      const falhou = (erro: string, passo: string) => setMensagem({ tipo: 'erro', texto: `${erro} (passo: ${passo})` })
      const chave = await dados.obterChavePush()
      if (!chave.ok) return falhou(chave.erro, 'chave')
      const sub = await push.subscrever(chave.valor)
      const guardada = await dados.guardarSubscricao(sub)
      if (!guardada.ok) {
        await push.cancelar().catch(() => null) // não deixa o telemóvel "meio ligado"
        return falhou(guardada.erro, 'guardar telemóvel')
      }
      const definicoes = await dados.guardarLembretes(config)
      if (!definicoes.ok) return falhou(definicoes.erro, 'guardar definições')
      setEstado({ tipo: 'pronto', ativo: true, permissao: 'granted' })
      setMensagem({ tipo: 'ok', texto: 'Lembretes ativados neste telemóvel.' })
    })

  const desativar = () =>
    fazer(async () => {
      const endpoint = await push.cancelar()
      setEstado({ tipo: 'pronto', ativo: false, permissao: push.permissao() })
      if (endpoint) {
        const r = await dados.removerSubscricao(endpoint)
        if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      }
      setMensagem({ tipo: 'ok', texto: 'Lembretes desligados neste telemóvel.' })
    })

  const guardar = () =>
    fazer(async () => {
      const minutos = horaParaMinutos(hora)
      const minutosDeitar = horaParaMinutos(horaDeitar)
      setErroHora(minutos === null ? 'Escolhe uma hora de 15 em 15 minutos (por exemplo, 17:30).' : null)
      setErroDeitar(deitar.ativo && minutosDeitar === null ? 'Escolhe uma hora de 15 em 15 minutos (por exemplo, 23:00).' : null)
      if (minutos === null || (deitar.ativo && minutosDeitar === null)) return
      const r = await dados.guardarLembretes({ ...config, minutos })
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      setConfig((c) => ({ ...c, minutos }))
      // Se o lembrete de deitar está desligado, guarda-se a hora anterior (não a que estiver escrita, que pode ser inválida).
      const novoDeitar = { ativo: deitar.ativo, minutos: minutosDeitar ?? deitar.minutos }
      const d = await dados.guardarDeitar(novoDeitar)
      if (!d.ok) return setMensagem({ tipo: 'erro', texto: d.erro })
      setDeitar(novoDeitar)
      setMensagem({ tipo: 'ok', texto: 'Definições guardadas.' })
    })

  const testar = () =>
    fazer(async () => {
      const r = await dados.enviarNotificacaoDeTeste()
      if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
      if (r.valor.enviadas > 0) return setMensagem({ tipo: 'ok', texto: 'Enviámos uma notificação de teste. Deve chegar em segundos.' })
      setMensagem({ tipo: 'erro', texto: 'Não conseguimos enviar o teste. Desliga e volta a ligar os lembretes.' })
    })

  if (estado.tipo === 'a-carregar') return null

  return (
    <section aria-labelledby="titulo-lembretes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-lembretes">
        Lembretes
      </h2>
      <div className="card account-card">
        {!push.suportado() ? (
          <p className="muted">Este browser não suporta notificações. No Android, usa o Chrome.</p>
        ) : estado.permissao === 'denied' ? (
          <p className="muted">
            As notificações estão bloqueadas para este site. Para as ligar, abre as definições do site no browser
            (o cadeado ao lado do endereço) e permite as notificações.
          </p>
        ) : !estado.ativo ? (
          <>
            <p>Recebe um aviso no telemóvel num dia de treino e quando a meta da semana estiver em risco.</p>
            <button type="button" className="btn btn--primary" onClick={() => void ativar()} disabled={aTrabalhar}>
              {aTrabalhar ? 'A ativar…' : 'Ativar lembretes'}
            </button>
          </>
        ) : (
          <>
            <label className="consentimento">
              <input type="checkbox" checked={config.treino} onChange={(e) => setConfig((c) => ({ ...c, treino: e.target.checked }))} />
              <span>Dia de treino (se ainda não registaste o treino)</span>
            </label>
            <label className="consentimento">
              <input type="checkbox" checked={config.emRisco} onChange={(e) => setConfig((c) => ({ ...c, emRisco: e.target.checked }))} />
              <span>Meta da semana em risco</span>
            </label>
            <Campo id="lembretes-hora" etiqueta="Hora do lembrete (hora de Lisboa)" type="time" step={900} value={hora}
              onChange={(e) => setHora(e.target.value)} erro={erroHora ?? undefined} />
            <label className="consentimento">
              <input type="checkbox" checked={deitar.ativo} onChange={(e) => setDeitar((d) => ({ ...d, ativo: e.target.checked }))} />
              <span>Hora de ir dormir (um aviso à noite)</span>
            </label>
            {deitar.ativo ? (
              <Campo id="lembretes-deitar" etiqueta="Hora de deitar (hora de Lisboa)" type="time" step={900} value={horaDeitar}
                onChange={(e) => setHoraDeitar(e.target.value)} erro={erroDeitar ?? undefined} />
            ) : null}
            <div className="form-acoes">
              <button type="button" className="btn btn--primary" onClick={() => void guardar()} disabled={aTrabalhar}>
                Guardar
              </button>
              <button type="button" className="btn" onClick={() => void testar()} disabled={aTrabalhar}>
                Enviar teste
              </button>
            </div>
            <button type="button" className="btn btn--ghost" onClick={() => void desativar()} disabled={aTrabalhar}>
              Desligar neste telemóvel
            </button>
          </>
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
