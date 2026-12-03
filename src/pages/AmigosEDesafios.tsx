import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Desafio, EstadoSocial, RespostaAoPedido } from '../amigos/tipos'
import { problemaNasDatas, ultimoDiaDoMes } from '../amigos/datas'
import { Campo } from '../auth/Campo'
import { useDados } from '../dados/contexto'
import { formatarDia } from '../bemestar/logica'

type Consentido = Extract<EstadoSocial, { consentimento: true }>
type Mensagem = { tipo: 'ok' | 'erro'; texto: string }

const TEXTO_DA_RESPOSTA: Record<RespostaAoPedido, Mensagem> = {
  enviado: { tipo: 'ok', texto: 'Pedido enviado. A outra pessoa tem de aceitar.' },
  amigos: { tipo: 'ok', texto: 'Já são amigos.' },
  'ja-enviado': { tipo: 'ok', texto: 'Já enviaste um pedido a essa pessoa. Falta ela aceitar.' },
  'nao-encontrado': { tipo: 'erro', texto: 'Não encontrámos esse código. Confirma com a pessoa (o código muda se ela o refizer).' },
  'limite-de-pedidos': { tipo: 'erro', texto: 'Tens 10 pedidos à espera. Cancela algum ou espera que aceitem.' },
  'limite-de-amigos': { tipo: 'erro', texto: 'Chegaste ao máximo de 30 amigos.' },
  'muitas-tentativas': { tipo: 'erro', texto: 'Demasiados códigos errados. Tenta outra vez dentro de uma hora.' },
}

function textoDaSemana(dias: number, meta: number | null): string {
  const dia = dias === 1 ? '1 dia' : `${dias} dias`
  return meta ? `${dia} esta semana (meta ${meta})` : `${dia} esta semana`
}

/** Amigos por código e desafios de dias de treino. Os amigos só veem contagens: nunca pesos, comida, sono nem corpo. */
export function AmigosEDesafios({ hoje }: { hoje: string }) {
  const dados = useDados()
  const [estado, setEstado] = useState<
    { tipo: 'a-carregar' } | { tipo: 'erro'; erro: string } | { tipo: 'pronto'; social: EstadoSocial; desafios: Desafio[] }
  >({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)
  /** Ações a decorrer: um segundo toque enquanto o primeiro não acabou é ignorado. */
  const emCurso = useRef(new Set<string>())
  const ativo = useRef(true)

  useEffect(() => {
    ativo.current = true
    return () => {
      ativo.current = false
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    void Promise.all([dados.carregarSocial(), dados.carregarDesafios()]).then(([s, d]) => {
      if (cancelado) return
      if (!s.ok) return setEstado({ tipo: 'erro', erro: s.erro })
      // Os desafios só existem para quem consentiu; se falharem, o resto funciona.
      setEstado({ tipo: 'pronto', social: s.valor, desafios: d.ok ? d.valor : [] })
    })
    return () => {
      cancelado = true
    }
  }, [dados, tentativa])

  const recarregar = useCallback(() => setTentativa((n) => n + 1), [])

  /** Corre uma ação uma só vez de cada vez; mostra o erro e recarrega no fim. */
  const agir = useCallback(
    async (chave: string, acao: () => Promise<{ ok: true; mensagem?: Mensagem } | { ok: false; erro: string }>) => {
      if (emCurso.current.has(chave)) return
      emCurso.current.add(chave)
      setMensagem(null)
      const r = await acao()
      emCurso.current.delete(chave)
      if (!ativo.current) return
      if (!r.ok) setMensagem({ tipo: 'erro', texto: r.erro })
      else if (r.mensagem) setMensagem(r.mensagem)
      recarregar()
    },
    [recarregar],
  )

  return (
    <section aria-labelledby="titulo-amigos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-amigos">
        Amigos e desafios
      </h2>
      {estado.tipo === 'a-carregar' ? (
        <p className="muted" role="status">
          A carregar…
        </p>
      ) : null}
      {estado.tipo === 'erro' ? (
        <>
          <p className="alert alert--error" role="alert">
            {estado.erro}
          </p>
          <button type="button" className="btn" onClick={recarregar}>
            Tentar outra vez
          </button>
        </>
      ) : null}
      {estado.tipo === 'pronto' && !estado.social.consentimento ? (
        <Consentimento aoAceitar={() => void agir('consentir', async () => dados.darConsentimentoSocial())} />
      ) : null}
      {mensagem ? (
        <p className={`alert ${mensagem.tipo === 'ok' ? 'alert--success' : 'alert--error'}`} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
        </p>
      ) : null}
      {estado.tipo === 'pronto' && estado.social.consentimento ? (
        <>
          <MeuCodigo social={estado.social} agir={agir} />
          <Amigos social={estado.social} agir={agir} />
          <Desafios hoje={hoje} social={estado.social} desafios={estado.desafios} agir={agir} />
        </>
      ) : null}
    </section>
  )
}

type Agir = (chave: string, acao: () => Promise<{ ok: true; mensagem?: Mensagem } | { ok: false; erro: string }>) => Promise<void>

function Consentimento({ aoAceitar }: { aoAceitar: () => void }) {
  return (
    <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p>Treina com amigos e faz desafios de dias de treino. Antes de começares, o que partilhas:</p>
      <ul>
        <li>Os teus amigos veem o teu nome, os dias em que treinaste esta semana e este mês e a tua meta semanal.</li>
        <li>Nunca veem pesos, comida, sono, medidas nem notas.</li>
        <li>Ninguém te encontra por nome ou email: só quem tiver o teu código de amigo te pode pedir amizade, e tu aceitas ou não.</li>
        <li>Podes retirar isto quando quiseres em Conquistas, Privacidade e dados. Isso apaga o código, as amizades e os desafios que criaste.</li>
      </ul>
      <button type="button" className="btn btn--primary" onClick={aoAceitar}>
        Aceito partilhar com amigos
      </button>
    </div>
  )
}

function MeuCodigo({ social, agir }: { social: Consentido; agir: Agir }) {
  const dados = useDados()
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(social.codigo)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p className="muted">O teu código de amigo</p>
      <p className="quote-text" aria-label={`O teu código de amigo é ${social.codigo.split('').join(' ')}`}>
        {social.codigo}
      </p>
      <p className="muted">Dá este código a quem quiseres como amigo. Quem o escrever fica a pedir; tu aceitas ou não.</p>
      <div className="quote-actions">
        <button type="button" className="btn" onClick={() => void copiar()}>
          {copiado ? 'Copiado' : 'Copiar código'}
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() =>
            void agir('mudar-codigo', async () => {
              const r = await dados.mudarCodigoDeAmigo()
              setCopiado(false)
              return r.ok ? { ok: true, mensagem: { tipo: 'ok', texto: 'Código novo. O antigo já não funciona; os amigos aceites ficam.' } } : r
            })
          }
        >
          Mudar código
        </button>
      </div>
    </div>
  )
}

function Amigos({ social, agir }: { social: Consentido; agir: Agir }) {
  const dados = useDados()
  const [codigo, setCodigo] = useState('')
  const [aRemover, setARemover] = useState<string | null>(null)

  function pedir(e: FormEvent) {
    e.preventDefault()
    const c = codigo.trim()
    if (!c) return
    void agir('pedir', async () => {
      const r = await dados.pedirAmizade(c)
      if (!r.ok) return r
      if (r.valor === 'enviado' || r.valor === 'amigos') setCodigo('')
      return { ok: true, mensagem: TEXTO_DA_RESPOSTA[r.valor] }
    })
  }

  return (
    <>
      <form className="card card--padded" onSubmit={pedir} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Campo
          id="codigo-amigo"
          etiqueta="Código de um amigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
        />
        <button type="submit" className="btn btn--primary" disabled={!codigo.trim()}>
          Pedir amizade
        </button>
      </form>

      {social.recebidos.length > 0 ? (
        <ul className="fav-list" aria-label="Pedidos de amizade recebidos">
          {social.recebidos.map((p) => (
            <li key={p.id} className="card fav-item">
              <p>
                <strong>{p.nome}</strong> quer ser teu amigo.
              </p>
              <div className="quote-actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  aria-label={`Aceitar o pedido de ${p.nome}`}
                  onClick={() => void agir(`pedido-${p.id}`, async () => dados.responderPedidoDeAmizade(p.id, true))}
                >
                  Aceitar
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  aria-label={`Recusar o pedido de ${p.nome}`}
                  onClick={() => void agir(`pedido-${p.id}`, async () => dados.responderPedidoDeAmizade(p.id, false))}
                >
                  Recusar
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {social.enviados.length > 0 ? (
        <ul className="fav-list" aria-label="Pedidos enviados">
          {social.enviados.map((p) => (
            <li key={p.id} className="card fav-item">
              <p>
                À espera de <strong>{p.nome}</strong>.
              </p>
              <button
                type="button"
                className="btn btn--ghost fav-remover"
                aria-label={`Cancelar o pedido a ${p.nome}`}
                onClick={() => void agir(`remover-${p.id}`, async () => dados.removerAmigo(p.id))}
              >
                Cancelar pedido
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {social.amigos.length === 0 ? (
        <p className="card empty">Ainda não tens amigos aqui. Troca códigos com alguém para treinarem em conjunto.</p>
      ) : (
        <ul className="fav-list" aria-label="Os teus amigos">
          {social.amigos.map((a) => (
            <li key={a.id} className="card fav-item">
              <p>
                <strong>{a.nome}</strong>
              </p>
              <p className="muted">
                {textoDaSemana(a.diasNaSemana, a.metaSemanal)} · {a.diasNoMes === 1 ? '1 dia' : `${a.diasNoMes} dias`} este mês
              </p>
              {aRemover === a.id ? (
                <div role="group" aria-label={`Confirmar remover ${a.nome}`} className="quote-actions">
                  <button
                    type="button"
                    className="btn btn--danger"
                    onClick={() => {
                      setARemover(null)
                      void agir(`remover-${a.id}`, async () => dados.removerAmigo(a.id))
                    }}
                  >
                    Sim, remover
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => setARemover(null)}>
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost fav-remover"
                  aria-label={`Remover ${a.nome} dos amigos`}
                  onClick={() => setARemover(a.id)}
                >
                  Remover
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Desafios({ hoje, social, desafios, agir }: { hoje: string; social: Consentido; desafios: Desafio[]; agir: Agir }) {
  const dados = useDados()
  const [aCriar, setACriar] = useState(false)
  const [nome, setNome] = useState('')
  const [inicio, setInicio] = useState(hoje)
  const [fim, setFim] = useState(ultimoDiaDoMes(hoje))
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [erro, setErro] = useState<string | null>(null)

  function criar(e: FormEvent) {
    e.preventDefault()
    const n = nome.trim()
    if (!n) return setErro('Dá um nome ao desafio.')
    const problema = problemaNasDatas(hoje, inicio, fim)
    if (problema) return setErro(problema)
    setErro(null)
    void agir('criar-desafio', async () => {
      const r = await dados.criarDesafio({ nome: n, inicio, fim, amigosIds: escolhidos })
      if (r.ok) {
        setACriar(false)
        setNome('')
        setEscolhidos([])
        return { ok: true, mensagem: { tipo: 'ok', texto: 'Desafio criado.' } }
      }
      return r
    })
  }

  return (
    <>
      <h3 className="section-title" style={{ fontSize: 16 }}>
        Desafios de dias de treino
      </h3>
      {desafios.length === 0 ? <p className="card empty">Ainda não tens desafios. Quem treinar mais dias entre as datas ganha.</p> : null}
      {desafios.length > 0 ? (
        <ul className="fav-list" aria-label="Os teus desafios">
          {desafios.map((d) => (
            <li key={d.id} className="card fav-item">
              <p>
                <strong>{d.nome}</strong>
              </p>
              <p className="muted">
                {formatarDia(d.inicio)} a {formatarDia(d.fim)}
                {d.fim < hoje ? ' · terminou' : ''}
              </p>
              {d.estado === 'convidado' ? (
                <>
                  <p>{d.criador} convidou-te.</p>
                  <div className="quote-actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      aria-label={`Entrar no desafio ${d.nome}`}
                      onClick={() => void agir(`desafio-${d.id}`, async () => dados.responderDesafio(d.id, true))}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      aria-label={`Recusar o desafio ${d.nome}`}
                      onClick={() => void agir(`desafio-${d.id}`, async () => dados.responderDesafio(d.id, false))}
                    >
                      Recusar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <ol aria-label={`Classificação de ${d.nome}`} style={{ margin: 0, paddingInlineStart: 20 }}>
                    {d.membros.map((m, i) => (
                      <li key={`${i}-${m.nome}`}>
                        {m.eu ? <strong>{m.nome} (tu)</strong> : m.nome}: {m.dias === 1 ? '1 dia' : `${m.dias} dias`}
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="btn btn--ghost fav-remover"
                    aria-label={d.meu ? `Apagar o desafio ${d.nome}` : `Sair do desafio ${d.nome}`}
                    onClick={() => void agir(`desafio-${d.id}`, async () => dados.sairDoDesafio(d.id))}
                  >
                    {d.meu ? 'Apagar desafio' : 'Sair'}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {!aCriar ? (
        <button type="button" className="btn" onClick={() => setACriar(true)}>
          Criar um desafio
        </button>
      ) : (
        <form className="card card--padded" onSubmit={criar} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Campo id="desafio-nome" etiqueta="Nome do desafio" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} />
          <Campo id="desafio-inicio" etiqueta="Primeiro dia" type="date" value={inicio} min={hoje} onChange={(e) => setInicio(e.target.value)} />
          <Campo id="desafio-fim" etiqueta="Último dia" type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} />
          {social.amigos.length > 0 ? (
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label">Convidar amigos</legend>
              {social.amigos.map((a) => (
                <label key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}>
                  <input
                    type="checkbox"
                    checked={escolhidos.includes(a.id)}
                    onChange={(e) => setEscolhidos((atual) => (e.target.checked ? [...atual, a.id] : atual.filter((x) => x !== a.id)))}
                  />
                  {a.nome}
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="muted">Só podes convidar amigos já aceites, ao criar o desafio.</p>
          )}
          {erro ? (
            <p className="error-text" role="alert">
              {erro}
            </p>
          ) : null}
          <div className="quote-actions">
            <button type="submit" className="btn btn--primary">
              Criar desafio
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setACriar(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </>
  )
}
