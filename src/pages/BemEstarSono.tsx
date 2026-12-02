import { Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import { descricaoDoGrafico, formatarDia, formatarDuracao, mediaDeSono, minutosDeSono, pontosDeSono } from '../bemestar/logica'
import { ProgressChart } from '../components/ProgressChart'
import type { RegistoSono } from '../bemestar/tipos'
import { useRegistos } from '../bemestar/useRegistos'
import { useDados } from '../dados/contexto'
import { somarDias } from '../lib/datas'
import { Escala } from './Escala'

type Props = { hoje: string; podeEscrever: boolean }

/** Sono: a que horas te deitaste e acordaste e como dormiste, com a média da semana. */
export function BemEstarSono({ hoje, podeEscrever }: Props) {
  const dados = useDados()
  const { estado, recarregar } = useRegistos(dados.carregarSono)
  const [data, setData] = useState(hoje)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const aApagar = useRef(new Set<string>())

  async function apagar(dia: string) {
    if (aApagar.current.has(dia)) return
    aApagar.current.add(dia)
    setMensagem(null)
    const r = await dados.apagarEntradaBemEstar('sono', dia)
    aApagar.current.delete(dia)
    if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
    recarregar()
  }

  if (estado.tipo === 'a-carregar') return <p className="muted" role="status">A carregar o teu sono…</p>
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
  const media = mediaDeSono(registos, hoje)
  const pontosSono = pontosDeSono(registos)

  return (
    <>
      <section className="card card--padded" aria-label="Resumo do sono">
        <p>
          <strong>Média dos últimos 7 dias:</strong> {media === null ? 'ainda sem registos' : formatarDuracao(media)}
        </p>
        <p className="muted">Para a maioria dos adultos, 7 a 9 horas é o intervalo recomendado.</p>
      </section>

      <section className="card card--padded" aria-label="Evolução do sono">
        {pontosSono.length >= 2 ? (
          <ProgressChart pontos={pontosSono} unidade="h" descricao={descricaoDoGrafico('Sono', 'h', pontosSono)} />
        ) : (
          <p className="muted">Com 2 ou mais noites registadas aparece aqui o gráfico do teu sono.</p>
        )}
      </section>

      {podeEscrever ? (
        <FormularioSono
          key={`${data}:${existente ? 'guardado' : 'novo'}`}
          hoje={hoje}
          data={data}
          aoMudarData={setData}
          existente={existente}
          aoGuardar={async (sono) => {
            setMensagem(null)
            const r = await dados.guardarSono(data, sono)
            if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
            setMensagem({ tipo: 'ok', texto: 'Sono guardado.' })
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
        <ul className="fav-list" aria-label="Registos de sono">
          {registos.slice(0, 14).map((r) => (
            <li key={r.data} className="card alimento">
              <span>
                <span className="exercise-name">{formatarDia(r.data)} · {formatarDuracao(r.minutos)}</span>
                <br />
                <span className="muted">{r.deitou} → {r.acordou} · qualidade {r.qualidade} de 5</span>
              </span>
              <button type="button" className="btn btn--ghost" aria-label={`Apagar o sono de ${formatarDia(r.data)}`}
                onClick={() => void apagar(r.data)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Ainda não registaste o sono. Faz o primeiro registo de manhã, quando acordares.</p>
      )}
    </>
  )
}

type PropsFormulario = {
  hoje: string
  data: string
  aoMudarData: (data: string) => void
  existente: RegistoSono | null
  aoGuardar: (sono: { deitou: string; acordou: string; qualidade: number }) => Promise<void>
}

function FormularioSono({ hoje, data, aoMudarData, existente, aoGuardar }: PropsFormulario) {
  const [deitou, setDeitou] = useState(existente?.deitou ?? '23:00')
  const [acordou, setAcordou] = useState(existente?.acordou ?? '07:00')
  const [qualidade, setQualidade] = useState<number | null>(existente?.qualidade ?? null)
  const [erros, setErros] = useState<{ data?: string; horas?: string; qualidade?: string }>({})
  const [aGuardar, setAGuardar] = useState(false)
  const emCurso = useRef(false)
  const minutos = minutosDeSono(deitou, acordou)
  const maisAntigo = somarDias(hoje, -30)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current) return
    const novos: typeof erros = {}
    if (data < maisAntigo || data > hoje) novos.data = 'Escolhe um dia dos últimos 30 dias.'
    if (minutos === null) novos.horas = 'Confirma as horas: o sono tem de ter entre 30 minutos e 18 horas.'
    if (qualidade === null) novos.qualidade = 'Escolhe como dormiste.'
    setErros(novos)
    if (Object.keys(novos).length > 0 || qualidade === null) return
    emCurso.current = true
    setAGuardar(true)
    try {
      await aoGuardar({ deitou, acordou, qualidade })
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  return (
    <form className="card card--padded auth-form" onSubmit={submeter} noValidate aria-label="Registar sono">
      <Campo id="sono-data" etiqueta="Dia em que acordaste" type="date" value={data} min={maisAntigo} max={hoje}
        onChange={(e) => aoMudarData(e.target.value)} erro={erros.data} />
      <Campo id="sono-deitou" etiqueta="Deitei-me às" type="time" value={deitou} onChange={(e) => setDeitou(e.target.value)} />
      <Campo id="sono-acordou" etiqueta="Acordei às" type="time" value={acordou} onChange={(e) => setAcordou(e.target.value)}
        erro={erros.horas} ajuda={minutos !== null ? `Dormiste ${formatarDuracao(minutos)}.` : undefined} />
      <Escala nome="sono-qualidade" legenda="Como dormiste?" extremos={['Muito mal', 'Muito bem']} valor={qualidade}
        aoMudar={setQualidade} erro={erros.qualidade} />
      <button type="submit" className="btn btn--primary" disabled={aGuardar}>
        {aGuardar ? 'A guardar…' : existente ? 'Atualizar sono' : 'Guardar sono'}
      </button>
    </form>
  )
}
