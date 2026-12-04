import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import type { Resultado } from '../dados/tipos'
import { procurarAlimentos, valoresPara, type Alimento } from '../nutricao/alimentos'
import { formatar, lerGramas, validarAlimento, type CamposAlimento } from '../nutricao/formularios'
import type { SuporteDeCamara } from '../nutricao/camara'
import { ATRIBUICAO_OFF, openFoodFacts, type OpenFoodFacts, type ProdutoEncontrado } from '../nutricao/openFoodFacts'
import type { AlimentoRecente } from '../nutricao/recentes'
import { NOMES_DAS_REFEICOES, type NovoAlimento, type Refeicao } from '../nutricao/tipos'
import { LeitorDeCodigo } from './LeitorDeCodigo'

type Props = {
  refeicao: Refeicao
  aoGuardar: (alimento: NovoAlimento) => Promise<Resultado<null>>
  aoCancelar: () => void
  /** A ligação ao Open Food Facts (os testes trocam-na por uma falsa). */
  off?: OpenFoodFacts
  /** Só para os testes: a câmara falsa (null = sem câmara). */
  camara?: SuporteDeCamara | null
  /** Alimentos registados há pouco, para repetir com um toque. */
  recentes?: readonly AlimentoRecente[]
}

type Externo =
  | { tipo: 'nenhum' }
  | { tipo: 'a-procurar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'resultados'; lista: ProdutoEncontrado[] }

const CAMPOS_VAZIOS: CamposAlimento = { nome: '', gramas: '', calorias: '', proteina: '' }

/** Adiciona um alimento a uma refeição: escolhido da tabela (com gramas) ou escrito à mão. */
export function AdicionarAlimento({ refeicao, aoGuardar, aoCancelar, off = openFoodFacts, camara, recentes = [] }: Props) {
  const [procura, setProcura] = useState('')
  const [escolhido, setEscolhido] = useState<Alimento | null>(null)
  const [gramas, setGramas] = useState('')
  const [aMao, setAMao] = useState(false)
  const [campos, setCampos] = useState<CamposAlimento>(CAMPOS_VAZIOS)
  const [erros, setErros] = useState<Partial<Record<keyof CamposAlimento, string>>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  // Marca imediata: toques muito rápidos em "Adicionar" só registam uma vez.
  const emCurso = useRef(false)
  const [externo, setExterno] = useState<Externo>({ tipo: 'nenhum' })
  const [aCarregarProduto, setACarregarProduto] = useState<string | null>(null)
  const emCursoOff = useRef(false)
  const [lerCodigo, setLerCodigo] = useState(false)
  const [erroCodigo, setErroCodigo] = useState<string | null>(null)
  const [aProcurarCodigo, setAProcurarCodigo] = useState(false)

  const resultados = escolhido ? [] : procurarAlimentos(procura)
  const gramasLidas = escolhido ? lerGramas(gramas) : null
  const previa = escolhido && gramasLidas !== null ? valoresPara(escolhido, gramasLidas) : null

  async function guardar(alimento: NovoAlimento) {
    if (emCurso.current) return
    emCurso.current = true
    setAGuardar(true)
    setErroGeral(null)
    try {
      const r = await aoGuardar(alimento)
      if (r.ok) aoCancelar()
      else setErroGeral(r.erro)
    } catch {
      setErroGeral('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  async function procurarNoOff() {
    if (emCursoOff.current || procura.trim() === '') return
    emCursoOff.current = true
    setExterno({ tipo: 'a-procurar' })
    try {
      const r = await off.procurar(procura)
      setExterno(r.ok ? { tipo: 'resultados', lista: r.valor } : { tipo: 'erro', erro: r.erro })
    } finally {
      emCursoOff.current = false
    }
  }

  async function escolherDoOff(produto: ProdutoEncontrado) {
    if (emCursoOff.current) return
    emCursoOff.current = true
    setACarregarProduto(produto.codigo)
    try {
      const r = await off.carregar(produto.codigo)
      if (r.ok) escolher(r.valor)
      else setExterno({ tipo: 'erro', erro: r.erro })
    } finally {
      emCursoOff.current = false
      setACarregarProduto(null)
    }
  }

  async function lerProdutoPorCodigo(codigo: string) {
    if (emCursoOff.current) return
    emCursoOff.current = true
    setAProcurarCodigo(true)
    setErroCodigo(null)
    try {
      const r = await off.carregar(codigo)
      if (r.ok) {
        setLerCodigo(false)
        escolher(r.valor)
      } else {
        setErroCodigo(r.erro)
      }
    } finally {
      emCursoOff.current = false
      setAProcurarCodigo(false)
    }
  }

  function escolher(a: Alimento) {
    setEscolhido(a)
    setGramas(String(a.porcao))
    setErroGeral(null)
  }

  /** Repetir um alimento recente: com gramas, como se viesse da tabela (por 100 g); sem gramas, à mão com os totais. */
  function repetir(r: AlimentoRecente) {
    if (r.gramas !== null && r.gramas > 0) {
      escolher({
        id: `recente:${r.nome}`,
        nome: r.nome,
        kcal: (r.calorias / r.gramas) * 100,
        prot: (r.proteinaG / r.gramas) * 100,
        porcao: r.gramas,
      })
    } else {
      setCampos({ nome: r.nome, gramas: '', calorias: String(r.calorias), proteina: formatar(r.proteinaG) })
      setErros({})
      setAMao(true)
    }
  }

  function submeterDaTabela(e: FormEvent) {
    e.preventDefault()
    if (!escolhido || gramasLidas === null || !previa) return
    void guardar({ refeicao, nome: escolhido.nome, gramas: gramasLidas, ...previa })
  }

  function submeterAMao(e: FormEvent) {
    e.preventDefault()
    const r = validarAlimento(campos)
    if (!r.ok) return setErros(r.erros)
    setErros({})
    void guardar({ refeicao, ...r.valor })
  }

  const nomeDaRefeicao = NOMES_DAS_REFEICOES[refeicao]
  if (lerCodigo) {
    return (
      <LeitorDeCodigo
        aoLer={(codigo) => void lerProdutoPorCodigo(codigo)}
        aoCancelar={() => { setLerCodigo(false); setErroCodigo(null) }}
        erro={erroCodigo}
        aOcupar={aProcurarCodigo}
        {...(camara !== undefined ? { suporte: camara } : {})}
      />
    )
  }
  const mudar = (campo: keyof CamposAlimento, valor: string) => setCampos((c) => ({ ...c, [campo]: valor }))

  return (
    <section className="card exercicio-form" aria-label={`Adicionar a ${nomeDaRefeicao}`}>
      <h3 className="section-title">Adicionar ao {nomeDaRefeicao.toLowerCase()}</h3>

      {aMao ? (
        <form className="auth-form" onSubmit={submeterAMao} noValidate>
          <Campo id="comida-nome" etiqueta="Nome do alimento" type="text" autoComplete="off" value={campos.nome}
            onChange={(e) => mudar('nome', e.target.value)} erro={erros.nome} />
          <Campo id="comida-gramas" etiqueta="Quantidade em gramas (opcional)" type="text" inputMode="decimal"
            autoComplete="off" value={campos.gramas} onChange={(e) => mudar('gramas', e.target.value)} erro={erros.gramas} />
          <div className="campos-duplos">
            <Campo id="comida-calorias" etiqueta="Calorias (kcal)" type="text" inputMode="numeric" autoComplete="off"
              value={campos.calorias} onChange={(e) => mudar('calorias', e.target.value)} erro={erros.calorias} />
            <Campo id="comida-proteina" etiqueta="Proteína (g)" type="text" inputMode="decimal" autoComplete="off"
              value={campos.proteina} onChange={(e) => mudar('proteina', e.target.value)} erro={erros.proteina} />
          </div>
          <p className="muted">Escreve os valores do total que comeste (não por 100 g).</p>
          {erroGeral ? <p className="alert alert--error" role="alert">{erroGeral}</p> : null}
          <div className="form-acoes">
            <button type="button" className="btn" onClick={() => setAMao(false)} disabled={aGuardar}>
              Voltar à procura
            </button>
            <button type="submit" className="btn btn--primary" disabled={aGuardar}>
              {aGuardar ? 'A guardar…' : 'Adicionar'}
            </button>
          </div>
        </form>
      ) : (
        <form className="auth-form" onSubmit={submeterDaTabela} noValidate>
          {escolhido ? (
            <>
              <p>
                <strong>{escolhido.nome}</strong>
                <br />
                <span className="muted">
                  {formatar(escolhido.kcal)} kcal e {formatar(escolhido.prot)} g de proteína por 100 g
                </span>
              </p>
              <Campo id="comida-gramas-tabela" etiqueta="Quantidade em gramas" type="text" inputMode="decimal"
                autoComplete="off" value={gramas} onChange={(e) => setGramas(e.target.value)}
                erro={gramasLidas === null ? 'Escreve um número entre 1 e 5000.' : undefined} />
              {escolhido.id.startsWith('off-') ? <p className="muted">Valores de Open Food Facts ({ATRIBUICAO_OFF}). Confirma-os na embalagem.</p> : null}
              {escolhido.id.startsWith('recente:') ? (
                <p className="muted">
                  Valores do teu registo anterior. Se vieram do Open Food Facts, são {ATRIBUICAO_OFF}. Confirma-os na embalagem.
                </p>
              ) : null}
              {previa ? (
                <p role="status">
                  {previa.calorias} kcal · {formatar(previa.proteinaG)} g de proteína
                </p>
              ) : null}
              {erroGeral ? <p className="alert alert--error" role="alert">{erroGeral}</p> : null}
              <div className="form-acoes">
                <button type="button" className="btn" onClick={() => setEscolhido(null)} disabled={aGuardar}>
                  Outro alimento
                </button>
                <button type="submit" className="btn btn--primary" disabled={aGuardar || !previa}>
                  {aGuardar ? 'A guardar…' : 'Adicionar'}
                </button>
              </div>
            </>
          ) : (
            <>
              {recentes.length > 0 && procura.trim() === '' ? (
                <>
                  <h4 className="muted">Recentes</h4>
                  <ul className="fav-list" aria-label="Alimentos recentes">
                    {recentes.map((r) => (
                      <li key={r.nome}>
                        <button type="button" className="btn resultado-alimento" onClick={() => repetir(r)}>
                          <span>{r.nome}</span>
                          <span className="muted">
                            {r.gramas !== null ? `${formatar(r.gramas)} g · ` : ''}
                            {r.calorias} kcal · {formatar(r.proteinaG)} g prot.
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <Campo id="comida-procura" etiqueta="Procurar alimento" type="search" autoComplete="off" value={procura}
                onChange={(e) => { setProcura(e.target.value); setExterno({ tipo: 'nenhum' }) }} ajuda="Por exemplo: frango, arroz, banana." />
              {resultados.length > 0 ? (
                <ul className="fav-list" aria-label="Resultados">
                  {resultados.map((a) => (
                    <li key={a.id}>
                      <button type="button" className="btn resultado-alimento" onClick={() => escolher(a)}>
                        <span>{a.nome}</span>
                        <span className="muted">{formatar(a.kcal)} kcal · {formatar(a.prot)} g prot. / 100 g</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : procura.trim() !== '' ? (
                <p className="muted">Nenhum alimento na tua tabela. Podes procurar no Open Food Facts ou escrever à mão.</p>
              ) : null}

              {procura.trim() !== '' ? (
                <button type="button" className="btn" onClick={() => void procurarNoOff()} disabled={externo.tipo === 'a-procurar' || aCarregarProduto !== null}>
                  {externo.tipo === 'a-procurar' ? 'A procurar…' : 'Procurar no Open Food Facts'}
                </button>
              ) : null}
              {externo.tipo === 'erro' ? <p className="alert alert--error" role="alert">{externo.erro}</p> : null}
              {externo.tipo === 'resultados' ? (
                <>
                  {externo.lista.length === 0 ? (
                    <p className="muted">Nenhum produto encontrado em Portugal.</p>
                  ) : (
                    <ul className="fav-list" aria-label="Resultados do Open Food Facts">
                      {externo.lista.map((p) => (
                        <li key={p.codigo}>
                          <button type="button" className="btn resultado-alimento" onClick={() => void escolherDoOff(p)} disabled={aCarregarProduto !== null}>
                            <span>{p.nome}</span>
                            {aCarregarProduto === p.codigo ? <span className="muted">A carregar os valores…</span> : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="muted">
                    Dados de <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a> ({ATRIBUICAO_OFF}), licença ODbL. O texto que escreveste é enviado para lá.
                  </p>
                </>
              ) : null}
              <div className="form-acoes">
                <button type="button" className="btn" onClick={aoCancelar}>
                  Cancelar
                </button>
                <button type="button" className="btn" onClick={() => setLerCodigo(true)}>
                  Ler código de barras
                </button>
                <button type="button" className="btn" onClick={() => setAMao(true)}>
                  Escrever à mão
                </button>
              </div>
            </>
          )}
        </form>
      )}
      {aMao || escolhido ? (
        <button type="button" className="btn btn--ghost" onClick={aoCancelar} disabled={aGuardar}>
          Cancelar
        </button>
      ) : null}
    </section>
  )
}
