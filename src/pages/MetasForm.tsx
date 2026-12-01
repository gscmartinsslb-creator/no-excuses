import { useRef, useState, type FormEvent } from 'react'
import { Campo } from '../auth/Campo'
import type { Resultado } from '../dados/tipos'
import { formatar, validarMetas, type CamposMetas } from '../nutricao/formularios'
import { calcularMetas } from '../nutricao/metas'
import type { BaseDasMetas, MetasDiarias } from '../nutricao/tipos'

type Props = {
  /** As metas atuais (null = ainda não há). */
  inicial: MetasDiarias | null
  base: BaseDasMetas
  diasDeTreino: number
  aoGuardar: (metas: MetasDiarias) => Promise<Resultado<null>>
  aoCancelar: () => void
}

export function MetasForm({ inicial, base, diasDeTreino, aoGuardar, aoCancelar }: Props) {
  const sugestao = calcularMetas(base, diasDeTreino)
  const [campos, setCampos] = useState<CamposMetas>({
    calorias: inicial ? String(inicial.calorias) : '',
    proteina: inicial ? String(inicial.proteinaG) : '',
  })
  const [erros, setErros] = useState<Partial<Record<keyof CamposMetas, string>>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const emCurso = useRef(false)

  async function submeter(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current) return
    const r = validarMetas(campos)
    setErroGeral(null)
    if (!r.ok) return setErros(r.erros)
    setErros({})
    emCurso.current = true
    setAGuardar(true)
    try {
      const guardado = await aoGuardar(r.valor)
      if (guardado.ok) aoCancelar()
      else setErroGeral(guardado.erro)
    } catch {
      setErroGeral('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  return (
    <section className="card exercicio-form" aria-labelledby="titulo-metas">
      <h2 className="section-title" id="titulo-metas">
        As tuas metas diárias
      </h2>

      {sugestao ? (
        <div>
          <p>
            Com os teus dados, o objetivo e {diasDeTreino} treinos por semana, sugerimos {sugestao.calorias} kcal e{' '}
            {formatar(sugestao.proteinaG)} g de proteína por dia.
          </p>
          <button
            type="button"
            className="btn"
            onClick={() =>
              setCampos({ calorias: String(sugestao.calorias), proteina: String(sugestao.proteinaG) })
            }
          >
            Usar a sugestão
          </button>
        </div>
      ) : (
        <p className="muted">Não deste os teus dados do corpo no questionário, por isso escreve tu as metas.</p>
      )}

      <form className="auth-form" onSubmit={submeter} noValidate>
        <Campo id="metas-calorias" etiqueta="Calorias por dia (kcal)" type="text" inputMode="numeric" autoComplete="off"
          value={campos.calorias} onChange={(e) => setCampos((c) => ({ ...c, calorias: e.target.value }))} erro={erros.calorias} />
        <Campo id="metas-proteina" etiqueta="Proteína por dia (g)" type="text" inputMode="numeric" autoComplete="off"
          value={campos.proteina} onChange={(e) => setCampos((c) => ({ ...c, proteina: e.target.value }))} erro={erros.proteina} />
        <p className="muted">
          É uma estimativa para te orientar e não substitui um nutricionista. Ajusta ao que te faz sentido.
        </p>
        {erroGeral ? <p className="alert alert--error" role="alert">{erroGeral}</p> : null}
        <div className="form-acoes">
          <button type="button" className="btn" onClick={aoCancelar} disabled={aGuardar}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar…' : 'Guardar metas'}
          </button>
        </div>
      </form>
    </section>
  )
}
