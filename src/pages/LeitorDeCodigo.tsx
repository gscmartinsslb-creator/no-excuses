import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import { CODIGO_VALIDO, suporteDoBrowser, type SuporteDeCamara } from '../nutricao/camara'

type Props = {
  /** Chamado uma só vez com o código lido (pela câmara ou escrito). */
  aoLer: (codigo: string) => void
  aoCancelar: () => void
  /** Uma mensagem de fora (por exemplo, "produto não encontrado"). */
  erro?: string | null
  /** A pedir o produto: o leitor espera. */
  aOcupar?: boolean
  /** Só para os testes. undefined = o do browser; null = sem câmara. */
  suporte?: SuporteDeCamara | null
}

const INTERVALO_MS = 400

/** Lê o código de barras com a câmara (se o browser deixar) ou aceita o código escrito à mão. */
export function LeitorDeCodigo({ aoLer, aoCancelar, erro, aOcupar = false, suporte }: Props) {
  const camara = useMemo(() => (suporte === undefined ? suporteDoBrowser() : suporte), [suporte])
  const [fluxo, setFluxo] = useState<MediaStream | null>(null)
  const [aAbrir, setAAbrir] = useState(false)
  const [erroCamara, setErroCamara] = useState<string | null>(null)
  const [escrito, setEscrito] = useState('')
  const [erroEscrito, setErroEscrito] = useState<string | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const jaLeu = useRef(false)
  const aOcuparRef = useRef(aOcupar)
  const montado = useRef(true)
  useEffect(() => {
    aOcuparRef.current = aOcupar
  }, [aOcupar])
  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  function entregar(codigo: string) {
    if (jaLeu.current) return
    jaLeu.current = true
    aoLer(codigo)
  }

  // Liga o vídeo ao fluxo e vai procurando códigos. Ao sair (ou ler um código) desliga a câmara.
  useEffect(() => {
    if (!fluxo || !camara) return
    const elemento = video.current
    if (elemento) elemento.srcObject = fluxo
    let aDetetar = false
    const temporizador = setInterval(async () => {
      if (aDetetar || !elemento || jaLeu.current || aOcuparRef.current) return
      aDetetar = true
      try {
        const codigo = (await camara.detetar(elemento)).find((c) => CODIGO_VALIDO.test(c))
        if (codigo) {
          fluxo.getTracks().forEach((t) => t.stop())
          setFluxo(null)
          entregar(codigo)
        }
      } catch {
        // Um fotograma que falha não é grave: tenta no seguinte.
      } finally {
        aDetetar = false
      }
    }, INTERVALO_MS)
    return () => {
      clearInterval(temporizador)
      fluxo.getTracks().forEach((t) => t.stop())
    }
  }, [fluxo, camara])

  async function abrirCamara() {
    if (!camara || aAbrir) return
    setAAbrir(true)
    setErroCamara(null)
    jaLeu.current = false
    try {
      const aberto = await camara.abrirCamara()
      // Se a pessoa já saiu deste ecrã enquanto a câmara abria, desliga-a logo (senão ficava ligada).
      if (montado.current) setFluxo(aberto)
      else aberto.getTracks().forEach((t) => t.stop())
    } catch (e) {
      const recusada = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
      if (!montado.current) return
      setErroCamara(
        recusada
          ? 'Não deste permissão para usar a câmara. Podes escrever o código em baixo.'
          : 'Não foi possível abrir a câmara. Podes escrever o código em baixo.',
      )
    } finally {
      if (montado.current) setAAbrir(false)
    }
  }

  function submeter(e: FormEvent) {
    e.preventDefault()
    const codigo = escrito.replace(/\s/g, '')
    if (!CODIGO_VALIDO.test(codigo)) return setErroEscrito('O código tem entre 8 e 14 números.')
    setErroEscrito(null)
    jaLeu.current = false
    entregar(codigo)
  }

  return (
    <section className="card exercicio-form" aria-label="Ler código de barras">
      <h3 className="section-title">Ler código de barras</h3>

      {camara ? (
        fluxo ? (
          <>
            <div className="camara-ecra">
              <video ref={video} autoPlay muted playsInline aria-label="Imagem da câmara" />
            </div>
            <p className="muted" role="status">
              {aOcupar ? 'A procurar o produto…' : 'Aponta a câmara ao código de barras da embalagem.'}
            </p>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => void abrirCamara()} disabled={aAbrir || aOcupar}>
            {aAbrir ? 'A abrir a câmara…' : 'Abrir a câmara'}
          </button>
        )
      ) : (
        <p className="muted">Este browser não consegue ler códigos com a câmara. Escreve o código em baixo.</p>
      )}
      {camara ? (
        <p className="muted">A imagem fica no teu telemóvel: só os números do código são enviados ao Open Food Facts.</p>
      ) : null}
      {erroCamara ? <p className="alert alert--error" role="alert">{erroCamara}</p> : null}

      <form className="auth-form" onSubmit={submeter} noValidate>
        <Campo id="codigo-barras" etiqueta="Ou escreve o código" type="text" inputMode="numeric" autoComplete="off"
          value={escrito} onChange={(e) => setEscrito(e.target.value)} erro={erroEscrito ?? undefined}
          ajuda="Os números por baixo das barras, por exemplo 5601009969135." />
        {erro ? <p className="alert alert--error" role="alert">{erro}</p> : null}
        <div className="form-acoes">
          <button type="button" className="btn" onClick={aoCancelar}>
            Voltar
          </button>
          <button type="submit" className="btn btn--primary" disabled={aOcupar}>
            {aOcupar ? 'A procurar…' : 'Procurar código'}
          </button>
        </div>
      </form>
    </section>
  )
}
