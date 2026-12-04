import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ProgressBar } from '../components/ProgressBar'
import { useDados } from '../dados/contexto'
import type { Resultado } from '../dados/tipos'
import { dataIsoLisboa, somarDias } from '../lib/datas'
import { formatar } from '../nutricao/formularios'
import { alimentosRecentes, type AlimentoRecente } from '../nutricao/recentes'
import { daRefeicao, somar } from '../nutricao/totais'
import {
  NOMES_DAS_REFEICOES,
  REFEICOES,
  type AlimentoRegistado,
  type BaseDasMetas,
  type MetasDiarias,
  type NovoAlimento,
  type Refeicao,
} from '../nutricao/tipos'
import { usePlano } from '../plano/contexto'
import { AdicionarAlimento } from './AdicionarAlimento'
import { MetasForm } from './MetasForm'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; metas: MetasDiarias | null; base: BaseDasMetas; itens: AlimentoRegistado[] }

/** O registo de comida do dia, por refeição, com as metas de calorias e proteína. */
export function Comida({ hoje }: { hoje: Date }) {
  const dados = useDados()
  const { diasPorSemana } = usePlano()
  const dia = dataIsoLisboa(hoje)
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  const [aAdicionar, setAAdicionar] = useState<Refeicao | null>(null)
  const [aEditarMetas, setAEditarMetas] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const aApagar = useRef(new Set<string>())
  const [recentes, setRecentes] = useState<AlimentoRecente[]>([])

  /** Os «Recentes» (últimos 30 dias). Se falhar, a lista simplesmente não aparece. */
  const carregarRecentes = useCallback(async () => {
    const r = await dados.carregarComidaRecente(somarDias(dia, -30))
    setRecentes(r.ok ? alimentosRecentes(r.valor) : [])
  }, [dados, dia])

  useEffect(() => {
    void carregarRecentes()
  }, [carregarRecentes])

  useEffect(() => {
    let cancelado = false
    setEstado({ tipo: 'a-carregar' })
    void Promise.all([dados.carregarMetas(), dados.carregarBaseDasMetas(), dados.carregarComida(dia)]).then(
      ([metas, base, itens]) => {
        if (cancelado) return
        const falha = [metas, base, itens].find((r) => !r.ok)
        if (falha && !falha.ok) return setEstado({ tipo: 'erro', erro: falha.erro })
        if (metas.ok && base.ok && itens.ok) {
          setEstado({ tipo: 'pronto', metas: metas.valor, base: base.valor, itens: itens.valor })
        }
      },
    )
    return () => {
      cancelado = true
    }
  }, [dados, dia, tentativa])

  const adicionar = useCallback(
    async (alimento: NovoAlimento): Promise<Resultado<null>> => {
      const r = await dados.adicionarComida(dia, alimento)
      if (!r.ok) return r
      const atual = await dados.carregarComida(dia)
      if (!atual.ok) {
        return { ok: false, erro: 'O alimento ficou guardado, mas não conseguimos atualizar o ecrã. Volta a abrir a página.' }
      }
      setEstado((e) => (e.tipo === 'pronto' ? { ...e, itens: atual.valor } : e))
      void carregarRecentes()
      return r
    },
    [dados, dia, carregarRecentes],
  )

  const guardarMetas = useCallback(
    async (metas: MetasDiarias): Promise<Resultado<null>> => {
      const r = await dados.guardarMetas(metas)
      if (r.ok) setEstado((e) => (e.tipo === 'pronto' ? { ...e, metas } : e))
      return r
    },
    [dados],
  )

  async function apagar(id: string) {
    if (aApagar.current.has(id)) return
    aApagar.current.add(id)
    setErroAcao(null)
    const r = await dados.apagarComida(id)
    aApagar.current.delete(id)
    if (!r.ok) return setErroAcao(r.erro)
    setEstado((e) => (e.tipo === 'pronto' ? { ...e, itens: e.itens.filter((i) => i.id !== id) } : e))
  }

  if (estado.tipo === 'a-carregar') {
    return (
      <p className="muted" role="status">
        A carregar a tua comida…
      </p>
    )
  }
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="alert alert--error" role="alert">
          {estado.erro}
        </p>
        <button type="button" className="btn" onClick={() => setTentativa((n) => n + 1)}>
          Tentar outra vez
        </button>
      </>
    )
  }

  const { metas, base, itens } = estado
  const total = somar(itens)

  return (
    <>
      <header>
        <h1 className="page-title">Comida</h1>
        <p className="page-lead">Regista o que comes hoje e acompanha as tuas metas.</p>
      </header>

      {aEditarMetas ? (
        <MetasForm
          inicial={metas}
          base={base}
          diasDeTreino={diasPorSemana}
          aoGuardar={guardarMetas}
          aoCancelar={() => setAEditarMetas(false)}
        />
      ) : (
        <section className="card level-card" aria-label="Metas de hoje">
          {metas ? (
            <>
              <ProgressBar label="Calorias" valor={total.calorias} max={metas.calorias}
                resumo={`${total.calorias} de ${metas.calorias} kcal`} />
              <ProgressBar label="Proteína" valor={total.proteinaG} max={metas.proteinaG}
                resumo={`${formatar(total.proteinaG)} de ${metas.proteinaG} g`} />
            </>
          ) : (
            <p>
              Hoje: {total.calorias} kcal e {formatar(total.proteinaG)} g de proteína. Define as tuas metas para
              acompanhares o progresso.
            </p>
          )}
          <button type="button" className="btn" onClick={() => setAEditarMetas(true)}>
            {metas ? 'Editar metas' : 'Definir metas'}
          </button>
        </section>
      )}

      {erroAcao ? (
        <p className="alert alert--error" role="alert">
          {erroAcao}
        </p>
      ) : null}

      {REFEICOES.map((refeicao) => {
        const daqui = daRefeicao(itens, refeicao)
        const subtotal = somar(daqui)
        const nome = NOMES_DAS_REFEICOES[refeicao]
        return (
          <section key={refeicao} aria-labelledby={`refeicao-${refeicao}`} className="refeicao">
            <h2 className="section-title" id={`refeicao-${refeicao}`}>
              {nome}
            </h2>
            {daqui.length > 0 ? (
              <>
                <ul className="fav-list" aria-label={`Alimentos: ${nome}`}>
                  {daqui.map((i) => (
                    <li key={i.id} className="card alimento">
                      <span>
                        <span className="exercise-name">{i.nome}</span>
                        <br />
                        <span className="muted">
                          {i.gramas !== null ? `${formatar(i.gramas)} g · ` : ''}
                          {i.calorias} kcal · {formatar(i.proteinaG)} g prot.
                        </span>
                      </span>
                      <button type="button" className="btn btn--ghost" aria-label={`Apagar ${i.nome}`}
                        onClick={() => void apagar(i.id)}>
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="muted">
                  Total: {subtotal.calorias} kcal · {formatar(subtotal.proteinaG)} g de proteína
                </p>
              </>
            ) : null}
            {aAdicionar === refeicao ? (
              <AdicionarAlimento refeicao={refeicao} aoGuardar={adicionar} aoCancelar={() => setAAdicionar(null)} recentes={recentes} />
            ) : (
              <button type="button" className="btn" onClick={() => setAAdicionar(refeicao)}>
                Adicionar ao {nome.toLowerCase()}
              </button>
            )}
          </section>
        )
      })}

      <section className="card" aria-label="Total do dia">
        <p>
          <strong>Total de hoje:</strong> {total.calorias} kcal · {formatar(total.proteinaG)} g de proteína
        </p>
      </section>
    </>
  )
}
