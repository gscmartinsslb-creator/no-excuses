import { Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import { formatarDia } from '../bemestar/logica'
import type { RegistoDiario } from '../bemestar/tipos'
import { useRegistos } from '../bemestar/useRegistos'
import { useDados } from '../dados/contexto'
import { somarDias } from '../lib/datas'
import { Escala } from './Escala'

type Props = { hoje: string; podeEscrever: boolean }

const MAX_NOTA = 500

/** Diário: energia, humor e uma nota curta, para encontrares padrões (sono, treino, comida). */
export function BemEstarDiario({ hoje, podeEscrever }: Props) {
  const dados = useDados()
  const { estado, recarregar } = useRegistos(dados.carregarDiario)
  const [data, setData] = useState(hoje)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const aApagar = useRef(new Set<string>())

  async function apagar(dia: string) {
    if (aApagar.current.has(dia)) return
    aApagar.current.add(dia)
    setMensagem(null)
    const r = await dados.apagarEntradaBemEstar('diario', dia)
    aApagar.current.delete(dia)
    if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
    recarregar()
  }

  if (estado.tipo === 'a-carregar') return <p className="muted" role="status">A carregar o teu diário…</p>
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

  return (
    <>
      {podeEscrever ? (
        <FormularioDiario
          key={`${data}:${existente ? 'guardado' : 'novo'}`}
          hoje={hoje}
          data={data}
          aoMudarData={setData}
          existente={existente}
          aoGuardar={async (diario) => {
            setMensagem(null)
            const r = await dados.guardarDiario(data, diario)
            if (!r.ok) return setMensagem({ tipo: 'erro', texto: r.erro })
            setMensagem({ tipo: 'ok', texto: 'Diário guardado.' })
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
        <ul className="fav-list" aria-label="Registos do diário">
          {registos.slice(0, 14).map((r) => (
            <li key={r.data} className="card alimento">
              <span>
                <span className="exercise-name">{formatarDia(r.data)} · energia {r.energia} de 5 · humor {r.humor} de 5</span>
                {r.nota ? (
                  <>
                    <br />
                    <span className="muted">{r.nota}</span>
                  </>
                ) : null}
              </span>
              <button type="button" className="btn btn--ghost" aria-label={`Apagar o diário de ${formatarDia(r.data)}`}
                onClick={() => void apagar(r.data)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Ainda não escreveste no diário. Basta um minuto por dia.</p>
      )}
    </>
  )
}

type PropsFormulario = {
  hoje: string
  data: string
  aoMudarData: (data: string) => void
  existente: RegistoDiario | null
  aoGuardar: (diario: { energia: number; humor: number; nota: string | null }) => Promise<void>
}

function FormularioDiario({ hoje, data, aoMudarData, existente, aoGuardar }: PropsFormulario) {
  const [energia, setEnergia] = useState<number | null>(existente?.energia ?? null)
  const [humor, setHumor] = useState<number | null>(existente?.humor ?? null)
  const [nota, setNota] = useState(existente?.nota ?? '')
  const [erros, setErros] = useState<{ data?: string; energia?: string; humor?: string }>({})
  const [aGuardar, setAGuardar] = useState(false)
  const emCurso = useRef(false)
  const maisAntigo = somarDias(hoje, -30)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current) return
    const novos: typeof erros = {}
    if (data < maisAntigo || data > hoje) novos.data = 'Escolhe um dia dos últimos 30 dias.'
    if (energia === null) novos.energia = 'Escolhe o teu nível de energia.'
    if (humor === null) novos.humor = 'Escolhe como te sentes.'
    setErros(novos)
    if (Object.keys(novos).length > 0 || energia === null || humor === null) return
    emCurso.current = true
    setAGuardar(true)
    try {
      await aoGuardar({ energia, humor, nota: nota.trim() === '' ? null : nota.trim() })
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  return (
    <form className="card card--padded auth-form" onSubmit={submeter} noValidate aria-label="Escrever no diário">
      <Campo id="diario-data" etiqueta="Dia" type="date" value={data} min={maisAntigo} max={hoje}
        onChange={(e) => aoMudarData(e.target.value)} erro={erros.data} />
      <Escala nome="diario-energia" legenda="Energia" extremos={['Sem energia', 'Cheio de energia']} valor={energia}
        aoMudar={setEnergia} erro={erros.energia} />
      <Escala nome="diario-humor" legenda="Humor" extremos={['Em baixo', 'Ótimo']} valor={humor}
        aoMudar={setHumor} erro={erros.humor} />
      <div className="field-group">
        <label htmlFor="diario-nota" className="label">Nota (opcional)</label>
        <textarea id="diario-nota" className="input" rows={3} maxLength={MAX_NOTA} value={nota}
          onChange={(e) => setNota(e.target.value)} />
        <p className="muted">{nota.length} de {MAX_NOTA} letras</p>
      </div>
      <button type="submit" className="btn btn--primary" disabled={aGuardar}>
        {aGuardar ? 'A guardar…' : existente ? 'Atualizar' : 'Guardar'}
      </button>
    </form>
  )
}
