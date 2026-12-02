import { Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import { descricaoDoGrafico, formatarDia, lerCintura, lerPeso, pontosDePeso } from '../bemestar/logica'
import { ProgressChart } from '../components/ProgressChart'
import type { RegistoCorpo } from '../bemestar/tipos'
import { useRegistos } from '../bemestar/useRegistos'
import { useDados } from '../dados/contexto'
import { somarDias } from '../lib/datas'

type Props = { hoje: string; podeEscrever: boolean }

const numeroPt = (n: number) => String(n).replace('.', ',')

/** Variação em relação ao registo anterior, com sinal: "−0,4 kg" ou "+0,2 kg". */
function variacao(atual: number, anterior: number | undefined): string | null {
  if (anterior === undefined) return null
  const d = Math.round((atual - anterior) * 10) / 10
  if (d === 0) return 'igual ao anterior'
  return `${d > 0 ? '+' : '−'}${numeroPt(Math.abs(d))} kg`
}

/** Corpo: peso (e cintura, se quiseres) ao longo do tempo. */
export function BemEstarCorpo({ hoje, podeEscrever }: Props) {
  const dados = useDados()
  const { estado, recarregar } = useRegistos(dados.carregarCorpo)
  const [data, setData] = useState(hoje)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const aApagar = useRef(new Set<string>())

  async function apagar(dia: string) {
    if (aApagar.current.has(dia)) return
    aApagar.current.add(dia)
    setMensagem(null)
    const r = await dados.apagarEntradaBemEstar('corpo', dia)
    aApagar.current.delete(dia)
    if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
    recarregar()
  }

  if (estado.tipo === 'a-carregar') return <p className="muted" role="status">A carregar o teu peso…</p>
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="alert alert--error" role="alert">{estado.erro}</p>
        <button type="button" className="btn" onClick={recarregar}>Tentar outra vez</button>
      </>
    )
  }

  const registos = estado.registos
  const existente = registos.find((r) => r.data === data) ?? null
  const pontosPeso = pontosDePeso(registos)

  return (
    <>
      <section className="card card--padded" aria-label="Evolução do peso">
        {pontosPeso.length >= 2 ? (
          <ProgressChart pontos={pontosPeso} unidade="kg" descricao={descricaoDoGrafico('Peso', 'kg', pontosPeso)} />
        ) : (
          <p className="muted">Com 2 ou mais registos aparece aqui o gráfico do teu peso.</p>
        )}
      </section>

      {podeEscrever ? (
        <FormularioCorpo
          key={`${data}:${existente ? 'guardado' : 'novo'}`}
          hoje={hoje}
          data={data}
          aoMudarData={setData}
          existente={existente}
          aoGuardar={async (corpo) => {
            setMensagem(null)
            const r = await dados.guardarCorpo(data, corpo)
            if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
            setMensagem({ tipo: 'ok', texto: 'Peso guardado.' })
            recarregar()
          }}
        />
      ) : null}

      {mensagem ? (
        <p className={`alert ${mensagem.tipo === 'ok' ? 'alert--success' : 'alert--error'}`} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
        </p>
      ) : null}

      {registos.length > 0 ? (
        <ul className="fav-list" aria-label="Registos de peso">
          {registos.slice(0, 20).map((r, i) => {
            const delta = variacao(r.pesoKg, registos[i + 1]?.pesoKg)
            return (
              <li key={r.data} className="card alimento">
                <span>
                  <span className="exercise-name">{formatarDia(r.data)} · {numeroPt(r.pesoKg)} kg</span>
                  <br />
                  <span className="muted">
                    {r.cinturaCm !== null ? `Cintura ${numeroPt(r.cinturaCm)} cm` : 'Sem cintura'}
                    {delta ? ` · ${delta}` : ''}
                  </span>
                </span>
                <button type="button" className="btn btn--ghost" aria-label={`Apagar o peso de ${formatarDia(r.data)}`}
                  onClick={() => void apagar(r.data)}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted">Ainda não registaste o peso. O melhor é pesares-te de manhã, em jejum, sempre nas mesmas condições.</p>
      )}
      <p className="muted">O peso varia de dia para dia. O que importa é a tendência ao longo de semanas, não um número isolado.</p>
    </>
  )
}

type PropsFormulario = {
  hoje: string
  data: string
  aoMudarData: (data: string) => void
  existente: RegistoCorpo | null
  aoGuardar: (corpo: { pesoKg: number; cinturaCm: number | null }) => Promise<void>
}

function FormularioCorpo({ hoje, data, aoMudarData, existente, aoGuardar }: PropsFormulario) {
  const [peso, setPeso] = useState(existente ? numeroPt(existente.pesoKg) : '')
  const [cintura, setCintura] = useState(existente?.cinturaCm != null ? numeroPt(existente.cinturaCm) : '')
  const [erros, setErros] = useState<{ data?: string; peso?: string; cintura?: string }>({})
  const [aGuardar, setAGuardar] = useState(false)
  const emCurso = useRef(false)
  const maisAntigo = somarDias(hoje, -30)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current) return
    const pesoKg = lerPeso(peso)
    const cinturaCm = lerCintura(cintura)
    const novos: typeof erros = {}
    if (data < maisAntigo || data > hoje) novos.data = 'Escolhe um dia dos últimos 30 dias.'
    if (pesoKg === null) novos.peso = 'Escreve o peso em kg, entre 25 e 400 (por exemplo 78,4).'
    if (cinturaCm === 'invalido') novos.cintura = 'Escreve a cintura em cm, entre 30 e 250, ou deixa em branco.'
    setErros(novos)
    if (Object.keys(novos).length > 0 || pesoKg === null || cinturaCm === 'invalido') return
    emCurso.current = true
    setAGuardar(true)
    try {
      await aoGuardar({ pesoKg, cinturaCm })
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  return (
    <form className="card card--padded auth-form" onSubmit={submeter} noValidate aria-label="Registar peso">
      <Campo id="corpo-data" etiqueta="Dia" type="date" value={data} min={maisAntigo} max={hoje}
        onChange={(e) => aoMudarData(e.target.value)} erro={erros.data} />
      <Campo id="corpo-peso" etiqueta="Peso (kg)" type="text" inputMode="decimal" autoComplete="off" value={peso}
        onChange={(e) => setPeso(e.target.value)} erro={erros.peso} />
      <Campo id="corpo-cintura" etiqueta="Cintura (cm, opcional)" type="text" inputMode="decimal" autoComplete="off"
        value={cintura} onChange={(e) => setCintura(e.target.value)} erro={erros.cintura} />
      <button type="submit" className="btn btn--primary" disabled={aGuardar}>
        {aGuardar ? 'A guardar…' : existente ? 'Atualizar' : 'Guardar'}
      </button>
    </form>
  )
}
