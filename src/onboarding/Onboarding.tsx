import { Dumbbell } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Campo } from '../auth/Campo'
import { useDados } from '../dados/contexto'
import { nomeCompleto } from '../lib/dias'
import { BIBLIOTECA, exercicioPorKey } from '../plano/biblioteca'
import { minutosEstimados } from '../plano/duracao'
import { nomeDoExercicio, textoSeries } from '../plano/formatar'
import { gerarPlano } from '../plano/gerador'
import { diaDeIso } from '../plano/semana'
import type { Plano } from '../plano/tipos'
import { ProgressBar } from '../components/ProgressBar'
import { GrupoOpcoes } from './GrupoOpcoes'
import {
  DIAS_DA_SEMANA,
  OPCOES_DIAS_POR_SEMANA,
  OPCOES_DURACAO,
  OPCOES_EQUIPAMENTO,
  OPCOES_NIVEL,
  OPCOES_OBJETIVO,
  OPCOES_SEXO,
  TEXTO_EQUIPAMENTO,
  TEXTO_OBJETIVO,
} from './opcoes'
import {
  comDiaAlternado,
  comDiasPorSemana,
  completar,
  PASSOS,
  rascunhoVazio,
  validarCorpo,
  validarPasso,
  type Rascunho,
} from './rascunho'

const TITULOS: Readonly<Record<(typeof PASSOS)[number], string>> = {
  objetivo: 'Qual é o teu objetivo?',
  nivel: 'Qual é o teu nível?',
  dias: 'Quantos treinos por semana?',
  equipamento: 'Onde vais treinar?',
  duracao: 'Quanto tempo tens por treino?',
  corpo: 'Fala-nos de ti',
  revisao: 'O teu plano está pronto',
}

type Props = {
  aoConcluir: (plano: Plano) => void
  /** Respostas com que o questionário começa (em «Mudar o meu plano», as atuais). */
  inicial?: Rascunho
  /** Com isto aparece «Cancelar» em todos os passos (só em «Mudar o meu plano»: na 1.ª vez não há para onde voltar). */
  aoCancelar?: () => void
  /**
   * Dentro da app (em «Mudar o meu plano»): sem ecrã próprio nem logótipo, porque o cabeçalho, os separadores
   * e o descanso entre séries continuam à volta. Na 1.ª vez (sem plano ainda) ocupa o ecrã todo.
   */
  embutido?: boolean
}

export function Onboarding({ aoConcluir, inicial, aoCancelar, embutido = false }: Props) {
  const dados = useDados()
  const [indice, setIndice] = useState(0)
  const [rascunho, setRascunho] = useState<Rascunho>(() => inicial ?? rascunhoVazio())
  const [tentou, setTentou] = useState(false)
  const [aGuardar, setAGuardar] = useState(false)
  const [erroGuardar, setErroGuardar] = useState<string | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const emCurso = useRef(false)

  const passo = PASSOS[indice] ?? 'objetivo'
  const erroPasso = validarPasso(passo, rascunho)

  // Ao mudar de passo, leva o foco para o título (ajuda quem usa leitor de ecrã).
  useEffect(() => {
    titulo.current?.focus()
  }, [passo])

  const plano = useMemo(() => {
    if (passo !== 'revisao') return null
    try {
      return gerarPlano(completar(rascunho), BIBLIOTECA)
    } catch {
      return null
    }
  }, [passo, rascunho])

  function continuar() {
    if (erroPasso) {
      setTentou(true)
      return
    }
    setTentou(false)
    setIndice((i) => Math.min(i + 1, PASSOS.length - 1))
  }

  function voltar() {
    setTentou(false)
    setErroGuardar(null)
    setIndice((i) => Math.max(i - 1, 0))
  }

  async function confirmar() {
    // A "marca" é imediata (o estado só atualiza entre eventos): toques muito rápidos guardam uma só vez.
    if (emCurso.current || !plano) return
    emCurso.current = true
    setAGuardar(true)
    setErroGuardar(null)
    try {
      const resultado = await dados.guardarOnboarding(completar(rascunho), plano)
      if (resultado.ok) aoConcluir(plano)
      else setErroGuardar(resultado.erro)
    } catch {
      setErroGuardar('Algo correu mal. Tenta outra vez dentro de instantes.')
    } finally {
      emCurso.current = false
      setAGuardar(false)
    }
  }

  function atualizarCorpo(parcial: Partial<Rascunho['corpo']>) {
    setRascunho((r) => ({ ...r, corpo: { ...r.corpo, ...parcial } }))
  }

  const errosCorpo = tentou ? validarCorpo(rascunho.corpo) : {}
  const mostrarErroGeral = tentou && erroPasso !== null && passo !== 'corpo'

  const conteudo = (
    <>

        <ProgressBar
          label="Progresso do questionário"
          valor={indice + 1}
          max={PASSOS.length}
          resumo={`Passo ${indice + 1} de ${PASSOS.length}`}
        />

        <header>
          <h1 className="page-title" id="titulo-passo" ref={titulo} tabIndex={-1}>
            {TITULOS[passo]}
          </h1>
        </header>

        {passo === 'objetivo' ? (
          <GrupoOpcoes
            nome="objetivo"
            rotuloId="titulo-passo"
            opcoes={OPCOES_OBJETIVO}
            valor={rascunho.objetivo}
            aoMudar={(objetivo) => setRascunho((r) => ({ ...r, objetivo }))}
          />
        ) : null}

        {passo === 'nivel' ? (
          <GrupoOpcoes
            nome="nivel"
            rotuloId="titulo-passo"
            opcoes={OPCOES_NIVEL}
            valor={rascunho.nivel}
            aoMudar={(nivel) => setRascunho((r) => ({ ...r, nivel }))}
          />
        ) : null}

        {passo === 'dias' ? (
          <>
            <GrupoOpcoes
              nome="dias-por-semana"
              rotuloId="titulo-passo"
              opcoes={OPCOES_DIAS_POR_SEMANA}
              valor={rascunho.diasPorSemana}
              aoMudar={(n) => setRascunho((r) => comDiasPorSemana(r, n))}
              emLinha
            />
            {rascunho.diasPorSemana !== null ? (
              <section className="dias-escolha" aria-labelledby="titulo-dias">
                <h2 className="section-title" id="titulo-dias">
                  Em que dias da semana?
                </h2>
                <div className="dias-semana" role="group" aria-labelledby="titulo-dias">
                  {DIAS_DA_SEMANA.map((d) => {
                    const marcado = rascunho.diasSemana.includes(d.iso)
                    const cheio = rascunho.diasSemana.length >= rascunho.diasPorSemana!
                    return (
                      <label key={d.iso} className="dia-chip">
                        <input
                          type="checkbox"
                          className="opcao-input"
                          checked={marcado}
                          disabled={!marcado && cheio}
                          onChange={() => setRascunho((r) => comDiaAlternado(r, d.iso))}
                        />
                        <span className="dia-chip-corpo">
                          <span aria-hidden="true">{d.curto}</span>
                          <span className="sr-only">{d.completo}</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
                <p className="muted" role="status">
                  Escolheste {rascunho.diasSemana.length} de {rascunho.diasPorSemana} dias.
                  {rascunho.diasSemana.length >= rascunho.diasPorSemana ? ' Para trocar, desmarca primeiro um dia.' : ''}
                </p>
              </section>
            ) : null}
          </>
        ) : null}

        {passo === 'equipamento' ? (
          <GrupoOpcoes
            nome="equipamento"
            rotuloId="titulo-passo"
            opcoes={OPCOES_EQUIPAMENTO}
            valor={rascunho.equipamento}
            aoMudar={(equipamento) => setRascunho((r) => ({ ...r, equipamento }))}
          />
        ) : null}

        {passo === 'duracao' ? (
          <GrupoOpcoes
            nome="duracao"
            rotuloId="titulo-passo"
            opcoes={OPCOES_DURACAO}
            valor={rascunho.duracaoMin}
            aoMudar={(duracaoMin) => setRascunho((r) => ({ ...r, duracaoMin }))}
          />
        ) : null}

        {passo === 'corpo' ? (
          rascunho.corpo.saltar ? (
            <section className="auth-form">
              <p className="alert alert--success" role="status">
                Escolheste não partilhar estes dados. Podes continuar sem eles.
              </p>
              <button type="button" className="btn" onClick={() => atualizarCorpo({ saltar: false })}>
                Preencher agora
              </button>
            </section>
          ) : (
            <section className="auth-form">
              <p className="page-lead">
                Usamos isto para calcular as tuas metas de calorias e proteína. Estes dados são só teus: mais ninguém os consegue ver.
              </p>
              <Campo
                id="idade"
                etiqueta="Idade"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={rascunho.corpo.idade}
                onChange={(e) => atualizarCorpo({ idade: e.target.value })}
                erro={errosCorpo.idade}
              />
              <Campo
                id="altura"
                etiqueta="Altura (cm)"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={rascunho.corpo.altura}
                onChange={(e) => atualizarCorpo({ altura: e.target.value })}
                erro={errosCorpo.altura}
              />
              <Campo
                id="peso"
                etiqueta="Peso (kg)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={rascunho.corpo.peso}
                onChange={(e) => atualizarCorpo({ peso: e.target.value })}
                erro={errosCorpo.peso}
              />
              <div className="field-group">
                <span className="label" id="rotulo-sexo">
                  Sexo
                </span>
                <GrupoOpcoes
                  nome="sexo"
                  rotuloId="rotulo-sexo"
                  opcoes={OPCOES_SEXO}
                  valor={rascunho.corpo.sexo}
                  aoMudar={(sexo) => atualizarCorpo({ sexo })}
                  emLinha
                />
                {errosCorpo.sexo ? <p className="error-text">{errosCorpo.sexo}</p> : null}
              </div>
              <div className="field-group">
                <label className="consentimento">
                  <input
                    type="checkbox"
                    checked={rascunho.corpo.consentimento}
                    onChange={(e) => atualizarCorpo({ consentimento: e.target.checked })}
                    aria-invalid={errosCorpo.consentimento ? true : undefined}
                  />
                  <span>
                    Consinto que a No Excuses guarde a minha idade, altura, peso e sexo para calcular as minhas metas.
                  </span>
                </label>
                {errosCorpo.consentimento ? <p className="error-text">{errosCorpo.consentimento}</p> : null}
              </div>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  atualizarCorpo({ saltar: true })
                  setTentou(false)
                }}
              >
                Saltar este passo
              </button>
            </section>
          )
        ) : null}

        {passo === 'revisao' ? (
          plano ? (
            <>
              <p className="page-lead">
                {plano.diasPorSemana} treinos por semana
                {rascunho.duracaoMin ? ` · ${rascunho.duracaoMin} min` : ''}
                {rascunho.equipamento ? ` · ${TEXTO_EQUIPAMENTO[rascunho.equipamento]}` : ''}
                {rascunho.objetivo ? ` · ${TEXTO_OBJETIVO[rascunho.objetivo]}` : ''}
              </p>
              {rascunho.equipamento === 'casa' ? (
                <p className="alert alert--success">
                  Sem material, o trabalho de costas é limitado. Com halteres ou um elástico, o plano melhora muito.
                </p>
              ) : null}
              <ul className="plano-lista" aria-label="Dias de treino">
                {plano.dias.map((dia) => (
                  <li key={dia.posicao} className="card plano-dia">
                    <h2 className="section-title">
                      {nomeCompleto(diaDeIso(dia.diaSemana))} · {dia.nome}
                    </h2>
                    <p className="muted">
                      {dia.foco} · cerca de{' '}
                      {Math.round(minutosEstimados(dia.exercicios, (k) => exercicioPorKey(k)?.tempo ?? false))} min
                    </p>
                    <ul className="exercise-preview">
                      {dia.exercicios.map((e) => (
                        <li key={e.exercicioKey}>
                          <span>{nomeDoExercicio(e.exercicioKey)}</span>
                          <span className="detail">{textoSeries(e)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              {erroGuardar ? (
                <p className="alert alert--error" role="alert">
                  {erroGuardar}
                </p>
              ) : null}
            </>
          ) : (
            <p className="alert alert--error" role="alert">
              Não foi possível montar o plano. Volta atrás e confirma as tuas respostas.
            </p>
          )
        ) : null}

        {mostrarErroGeral ? (
          <p className="alert alert--error" role="alert">
            {erroPasso}
          </p>
        ) : null}

        <div className="wizard-acoes">
          {indice > 0 ? (
            <button type="button" className="btn" onClick={voltar} disabled={aGuardar}>
              Voltar
            </button>
          ) : (
            <span />
          )}
          {passo === 'revisao' ? (
            <button type="button" className="cta" onClick={() => void confirmar()} disabled={aGuardar || !plano}>
              {aGuardar ? 'A guardar…' : 'Confirmar e começar'}
            </button>
          ) : (
            <button type="button" className="cta" onClick={continuar}>
              Continuar
            </button>
          )}
        </div>
        {aoCancelar ? (
          <button type="button" className="btn btn--ghost" onClick={aoCancelar} disabled={aGuardar}>
            Cancelar
          </button>
        ) : null}
    </>
  )

  if (embutido) return <div className="wizard wizard--embutido">{conteudo}</div>

  return (
    <div className="app">
      <main className="wizard">
        <span className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            <Dumbbell size={16} strokeWidth={2.5} />
          </span>
          No Excuses
        </span>
        {conteudo}
      </main>
    </div>
  )
}
