import { useRef, useState, type FormEvent } from 'react'
import { useDados } from '../dados/contexto'
import { MAX_SUGESTAO, validarSugestao, type TipoDeSugestao } from '../sugestoes/validar'
import { VERSAO_DA_APP } from '../sugestoes/versao'

const TIPOS: ReadonlyArray<{ valor: TipoDeSugestao; texto: string }> = [
  { valor: 'sugestao', texto: 'Sugestão' },
  { valor: 'problema', texto: 'Algo não funciona' },
]

/** Secção das Definições: escrever uma sugestão ou um erro; fica guardada na base de dados, ligada à conta. */
export function EnviarSugestao() {
  const dados = useDados()
  const [tipo, setTipo] = useState<TipoDeSugestao>('sugestao')
  const [texto, setTexto] = useState('')
  const [erroTexto, setErroTexto] = useState<string | null>(null)
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const [enviada, setEnviada] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)
  const emCurso = useRef(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current) return
    const erro = validarSugestao(texto)
    setErroTexto(erro)
    if (erro) return
    emCurso.current = true
    setAEnviar(true)
    setErroEnvio(null)
    setEnviada(false)
    try {
      const r = await dados.enviarSugestao({
        tipo,
        texto: texto.trim(),
        contexto: { userAgent: navigator.userAgent, versao: VERSAO_DA_APP, largura: window.innerWidth },
      })
      if (r.ok) {
        setTexto('')
        setEnviada(true)
      } else {
        setErroEnvio(r.erro)
      }
    } catch {
      setErroEnvio('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAEnviar(false)
    }
  }

  return (
    <section aria-labelledby="titulo-sugestao" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="section-title" id="titulo-sugestao">
        Enviar sugestão ou erro
      </h2>
      <form className="card card--padded" onSubmit={(e) => void enviar(e)} noValidate>
        <p>Alguma coisa não funciona, é confusa ou falta? Diz-nos: lemos tudo.</p>
        <fieldset className="aparencia">
          <legend>É uma…</legend>
          {TIPOS.map((t) => (
            <label key={t.valor} className="preferencia">
              <input type="radio" name="tipo-sugestao" value={t.valor} checked={tipo === t.valor} onChange={() => setTipo(t.valor)} />
              <span>{t.texto}</span>
            </label>
          ))}
        </fieldset>
        <div className="field-group">
          <label htmlFor="sugestao-texto" className="label">
            A tua mensagem
          </label>
          <textarea
            id="sugestao-texto"
            className="input"
            rows={5}
            maxLength={MAX_SUGESTAO}
            value={texto}
            aria-invalid={erroTexto ? true : undefined}
            aria-describedby={erroTexto ? 'sugestao-erro' : undefined}
            onChange={(e) => {
              setTexto(e.target.value)
              setEnviada(false)
            }}
          />
          <p className="muted">
            {texto.length}/{MAX_SUGESTAO}
          </p>
          {erroTexto ? (
            <p className="error-text" id="sugestao-erro">
              {erroTexto}
            </p>
          ) : null}
        </div>
        <p className="muted">
          Fica guardada com a tua conta (para te podermos responder), junto com a versão da app e o tipo de telemóvel.
        </p>
        {erroEnvio ? (
          <p className="alert alert--error" role="alert">
            {erroEnvio}
          </p>
        ) : null}
        {/* A região do «enviado» existe antes de haver texto: só assim o leitor de ecrã anuncia o que lá aparece. */}
        <div role="status">
          {enviada ? <p className="alert alert--success">Obrigado! A tua mensagem foi enviada.</p> : null}
        </div>
        <button type="submit" className="btn btn--primary" disabled={aEnviar}>
          {aEnviar ? 'A enviar…' : 'Enviar'}
        </button>
      </form>
    </section>
  )
}
