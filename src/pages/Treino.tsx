import { ChevronDown, ChevronUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ProgressChart } from '../components/ProgressChart'
import { useDados } from '../dados/contexto'
import { chaveDia, nomeCompleto } from '../lib/dias'
import type { Resultado } from '../dados/tipos'
import { usePlano, usePlanoAcoes } from '../plano/contexto'
import {
  ehProprio,
  eDeTempo,
  nomeDoExercicio,
  pesoEOpcional,
  textoSeries,
  textoUltimaVez,
  type Proprios,
} from '../plano/formatar'
import { exercicioPorKey } from '../plano/biblioteca'
import { proximoTreino, treinoDoDia } from '../plano/semana'
import type { ExercicioPlano, ParametrosExercicio } from '../plano/tipos'
import { useProgresso } from '../progresso/contexto'
import { evolucaoDoExercicio } from '../progresso/evolucao'
import { melhorCarga } from '../progresso/recordes'
import { sugerirCarga } from '../progresso/sugestao'
import type { NotaDeExercicio, PontoHistorico, SerieRegistada, UltimaNota } from '../progresso/tipos'
import { BonecoExercicio } from '../boneco/BonecoExercicio'
import { animacaoDoExercicio } from '../boneco/mapa'
import { AdicionarDaBiblioteca } from './AdicionarDaBiblioteca'
import { EditarExercicioForm } from './EditarExercicioForm'
import { ExercicioProprioForm } from './ExercicioProprioForm'
import { useDescanso } from '../treino/contexto'
import { CalculadoraDeDiscos } from '../treino/CalculadoraDeDiscos'
import { useEcraLigado } from '../treino/ecraLigado'
import { lerInicio, marcarInicio } from '../treino/inicio'
import { lerPreferencias } from '../treino/preferencias'
import { ResumoDoTreino } from '../treino/ResumoDoTreino'
import { NotaDoExercicio } from '../historico/NotaDoExercicio'
import { SerieLinha } from './SerieLinha'

type Carga =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; series: SerieRegistada[]; historico: PontoHistorico[] }

function ExercicioCartao({
  exercicio,
  nomeDia,
  aberto,
  aoAlternar,
  guardadas,
  historico,
  hojeIso,
  proprios,
  aoGuardada,
  aoApagada,
  aoRemover,
  ultimoDoDia,
  ultimasSeries,
  aoAtualizar,
  aoTrocar,
  aoMover,
  podeSubir,
  podeDescer,
  notaDeHoje,
  ultimaNota,
}: {
  /** A nota de hoje (null = ainda a carregar ou não deu para carregar: não se mostra o campo). */
  notaDeHoje: string | null
  /** A nota mais recente deste exercício, de um dia anterior. */
  ultimaNota: UltimaNota | undefined
  exercicio: ExercicioPlano
  nomeDia: string
  aberto: boolean
  aoAlternar: () => void
  guardadas: readonly SerieRegistada[]
  historico: readonly PontoHistorico[]
  hojeIso: string
  proprios: Proprios
  /** Avisa a página de que uma série ficou guardada (para não perder o valor ao fechar o exercício). */
  aoGuardada: (serie: SerieRegistada) => void
  aoApagada: (exercicioKey: string, numero: number) => void
  /** Tira o exercício do plano (o histórico fica). */
  aoRemover?: () => Promise<Resultado<null>>
  /** É o único exercício deste dia: o dia nunca fica vazio. */
  ultimoDoDia: boolean
  /** Todas as séries da última vez que este exercício foi treinado (para sugerir a carga). */
  ultimasSeries: readonly SerieRegistada[]
  /** Editar o plano: mudar valores, trocar por outro e mudar a ordem (só existem se o plano estiver guardado). */
  aoAtualizar?: (parametros: ParametrosExercicio) => Promise<Resultado<null>>
  aoTrocar?: () => void
  aoMover?: (delta: -1 | 1) => Promise<Resultado<null>>
  podeSubir: boolean
  podeDescer: boolean
}) {
  const { registarSerie, apagarSerie, cargas, resumo } = useProgresso()
  const descanso = useDescanso()
  const chave = exercicio.exercicioKey
  const idCorpo = `corpo-${chave}`
  const emSegundos = eDeTempo(chave, proprios)
  const nome = nomeDoExercicio(chave, proprios)
  const animacao = ehProprio(chave) ? null : animacaoDoExercicio(chave)
  const [aConfirmarRemocao, setAConfirmarRemocao] = useState(false)
  const [aRemover, setARemover] = useState(false)
  const [erroRemover, setErroRemover] = useState<string | null>(null)
  const [aEditar, setAEditar] = useState(false)
  const [erroMover, setErroMover] = useState<string | null>(null)
  const [aMover, setAMover] = useState(false)

  async function mover(delta: -1 | 1) {
    if (!aoMover || aMover) return
    setAMover(true)
    setErroMover(null)
    const r = await aoMover(delta)
    if (!r.ok) setErroMover(r.erro)
    setAMover(false)
  }

  async function remover() {
    if (!aoRemover || aRemover) return
    if (ultimoDoDia) {
      setErroRemover('Este é o único exercício do dia. Junta outro antes de tirar este.')
      return
    }
    setARemover(true)
    setErroRemover(null)
    const r = await aoRemover()
    if (!r.ok) {
      setErroRemover(r.erro)
      setARemover(false)
    }
    // Se correu bem, o plano atualiza-se e este cartão desaparece.
  }

  // A última vez é o treino mais recente ANTES de hoje (o de hoje ainda está a ser escrito).
  const anteriores = historico.filter((p) => p.data < hojeIso)
  const ultima = anteriores[anteriores.length - 1]
  const evolucao = evolucaoDoExercicio(historico, resumo.recordes, emSegundos)
  const recorde = cargas ? melhorCarga(cargas, chave) : null
  const sugestao = sugerirCarga(
    ultimasSeries,
    { series: exercicio.series, repsMax: exercicio.repsMax },
    exercicioPorKey(chave)?.composto ?? false,
    emSegundos,
  )

  return (
    <li className="card exercise">
      <button
        type="button"
        className="exercise-head"
        aria-expanded={aberto}
        aria-controls={idCorpo}
        onClick={aoAlternar}
      >
        <span>
          <span className="exercise-name">{nome}</span>
          <br />
          <span className="muted">
            {ehProprio(chave) ? 'Exercício meu · ' : ''}
            {textoSeries(exercicio, proprios)}
          </span>
        </span>
        {aberto ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
      </button>

      {aberto ? (
        <div className="exercise-body" id={idCorpo}>
          <span className="last-time">
            {ultima ? textoUltimaVez(chave, ultima.pesoKg, ultima.reps, proprios) : 'Primeira vez neste exercício'}
          </span>
          {sugestao ? (
            <p className="sugestao">
              <strong>Sugestão:</strong> {sugestao.texto}
              <span className="muted"> Regra simples, não substitui um treinador.</span>
            </p>
          ) : null}
          {ultimaNota ? (
            <span className="muted">
              Nota de {ultimaNota.data.slice(8, 10)}/{ultimaNota.data.slice(5, 7)}: {ultimaNota.texto}
            </span>
          ) : null}
          {recorde ? (
            <span className="muted">
              Recorde: {String(recorde.pesoKg).replace('.', ',')} kg ({recorde.data.slice(8, 10)}/{recorde.data.slice(5, 7)})
            </span>
          ) : null}

          {animacao ? <BonecoExercicio key={animacao.id} animacao={animacao} nomeDoExercicio={nome} /> : null}


          <div className="sets">
            <span className="sets-head">Série</span>
            <span className="sets-head">Carga (kg)</span>
            <span className="sets-head">{emSegundos ? 'Segundos' : 'Repetições'}</span>
            <span className="sets-head" aria-hidden="true" />
            {Array.from({ length: exercicio.series }, (_, i) => {
              const numero = i + 1
              const guardada = guardadas.find((s) => s.numero === numero)
              return (
                <SerieLinha
                  key={numero}
                  exercicioKey={chave}
                  numero={numero}
                  inicial={guardada ? { kg: guardada.pesoKg > 0 ? String(guardada.pesoKg) : '', reps: String(guardada.reps) } : null}
                  pesoOpcional={pesoEOpcional(chave, proprios)}
                  emSegundos={emSegundos}
                  sugestaoKg={sugestao ? sugestao.pesoKg : ultima && ultima.pesoKg > 0 ? ultima.pesoKg : undefined}
                  aoGuardar={async (serie, { nova }) => {
                    const completa = { exercicioKey: chave, ...serie }
                    const r = await registarSerie(nomeDia, completa)
                    if (r.ok) {
                      aoGuardada(completa)
                      // Só uma série nova começa o descanso (editar uma já guardada não o recomeça).
                      if (nova) {
                        marcarInicio(localStorage, hojeIso, Date.now())
                        if (lerPreferencias().descansoAutomatico) descanso.iniciar(exercicio.descansoSeg)
                      }
                    }
                    return r
                  }}
                  aoApagar={async () => {
                    const r = await apagarSerie(chave, numero)
                    if (r.ok) aoApagada(chave, numero)
                    return r
                  }}
                />
              )
            })}
          </div>

          {notaDeHoje !== null ? <NotaDoExercicio data={hojeIso} exercicioKey={chave} inicial={notaDeHoje} /> : null}

          {evolucao ? (
            <ProgressChart pontos={evolucao.pontos} unidade={evolucao.unidade} descricao={evolucao.descricao} />
          ) : null}

          {aoAtualizar && aEditar ? (
            <EditarExercicioForm
              exercicio={exercicio}
              tempo={emSegundos}
              aoGuardar={aoAtualizar}
              aoCancelar={() => setAEditar(false)}
            />
          ) : aoAtualizar || aoTrocar || aoMover ? (
            <div className="plano-acoes" role="group" aria-label="Editar o plano">
              {aoAtualizar ? (
                <button type="button" className="btn" onClick={() => setAEditar(true)}>
                  Mudar séries e descanso
                </button>
              ) : null}
              {aoTrocar ? (
                <button type="button" className="btn" onClick={aoTrocar}>
                  Trocar por outro
                </button>
              ) : null}
              {aoMover ? (
                <>
                  <button type="button" className="btn" onClick={() => void mover(-1)} disabled={!podeSubir || aMover}>
                    Subir
                  </button>
                  <button type="button" className="btn" onClick={() => void mover(1)} disabled={!podeDescer || aMover}>
                    Descer
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
          {erroMover ? (
            <p className="alert alert--error" role="alert">
              {erroMover}
            </p>
          ) : null}

          {aoRemover ? (
            aConfirmarRemocao ? (
              <div className="remover-confirmacao">
                <p>Tirar «{nome}» do teu plano? O que já registaste continua guardado no histórico.</p>
                {erroRemover ? (
                  <p className="alert alert--error" role="alert">
                    {erroRemover}
                  </p>
                ) : null}
                <div className="form-acoes">
                  <button type="button" className="btn" onClick={() => setAConfirmarRemocao(false)} disabled={aRemover}>
                    Cancelar
                  </button>
                  <button type="button" className="btn btn--perigo" onClick={() => void remover()} disabled={aRemover}>
                    {aRemover ? 'A remover…' : 'Remover do plano'}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn--ghost" onClick={() => setAConfirmarRemocao(true)}>
                Remover do plano
              </button>
            )
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function Treino({ hoje }: { hoje: Date }) {
  const plano = usePlano()
  const acoes = usePlanoAcoes()
  const dados = useDados()
  const { hoje: hojeIso } = useProgresso()
  const descanso = useDescanso()
  const [aAdicionar, setAAdicionar] = useState(false)
  const [aAdicionarDaBiblioteca, setAAdicionarDaBiblioteca] = useState(false)
  /** O exercício que se está a trocar por outro (mostra a escolha no lugar da lista). */
  const [aTrocar, setATrocar] = useState<ExercicioPlano | null>(null)
  // Quando terminas o treino, guarda-se a hora (para a duração) e abre-se o resumo.
  const [terminadoEm, setTerminadoEm] = useState<number | null>(null)
  useEcraLigado(useMemo(() => lerPreferencias().ecraLigado, []))
  const dia = chaveDia(hoje)
  const treinoDeHoje = treinoDoDia(plano, dia)
  const seguinte = treinoDeHoje ? null : proximoTreino(plano, dia)
  const treino = treinoDeHoje ?? seguinte?.treino
  const diaDoTreino = treinoDeHoje ? dia : seguinte?.dia

  const chaves = useMemo(() => treino?.exercicios.map((e) => e.exercicioKey) ?? [], [treino])
  const chavesComoTexto = chaves.join('|')
  const [aberto, setAberto] = useState<string | null>(() => chaves[0] ?? null)
  const [carga, setCarga] = useState<Carga>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)
  // A sugestão de carga é um extra: se não carregar (sem internet), o treino funciona na mesma.
  const [ultimas, setUltimas] = useState<SerieRegistada[]>([])

  useEffect(() => {
    if (chaves.length === 0) return
    let cancelado = false
    setCarga({ tipo: 'a-carregar' })
    void Promise.all([dados.carregarSeriesDoDia(hojeIso), dados.carregarHistorico(chaves)]).then(
      ([series, historico]) => {
        if (cancelado) return
        if (!series.ok) return setCarga({ tipo: 'erro', erro: series.erro })
        if (!historico.ok) return setCarga({ tipo: 'erro', erro: historico.erro })
        setCarga({ tipo: 'pronto', series: series.valor, historico: historico.valor })
      },
    )
    return () => {
      cancelado = true
    }
    // As chaves entram como texto para só recarregar quando o treino mostrado muda de facto.
  }, [dados, hojeIso, chavesComoTexto, tentativa])

  // As notas também são um extra: se não carregarem, o campo de nota não aparece e o treino funciona na mesma.
  const [notasDeHoje, setNotasDeHoje] = useState<NotaDeExercicio[] | null>(null)
  const [ultimasNotas, setUltimasNotas] = useState<UltimaNota[]>([])

  useEffect(() => {
    if (chaves.length === 0) return
    let cancelado = false
    void dados.carregarNotasDoDia(hojeIso).then((r) => {
      if (!cancelado && r.ok) setNotasDeHoje(r.valor)
    })
    void dados.carregarUltimasNotas(chaves, hojeIso).then((r) => {
      if (!cancelado && r.ok) setUltimasNotas(r.valor)
    })
    return () => {
      cancelado = true
    }
    // As chaves entram como texto para só recarregar quando o treino mostrado muda de facto.
  }, [dados, hojeIso, chavesComoTexto])

  useEffect(() => {
    if (chaves.length === 0) return
    let cancelado = false
    void dados.carregarUltimasSeries(chaves, hojeIso).then((r) => {
      if (!cancelado && r.ok) setUltimas(r.valor)
    })
    return () => {
      cancelado = true
    }
    // As chaves entram como texto para só recarregar quando o treino mostrado muda de facto.
  }, [dados, hojeIso, chavesComoTexto])

  /** Mantém na página as séries já guardadas, para aparecerem outra vez se fechares e abrires o exercício. */
  function guardouSerie(serie: SerieRegistada) {
    setCarga((c) =>
      c.tipo === 'pronto'
        ? {
            ...c,
            series: [
              ...c.series.filter((s) => !(s.exercicioKey === serie.exercicioKey && s.numero === serie.numero)),
              serie,
            ],
          }
        : c,
    )
  }

  function apagouSerie(exercicioKey: string, numero: number) {
    setCarga((c) =>
      c.tipo === 'pronto'
        ? { ...c, series: c.series.filter((s) => !(s.exercicioKey === exercicioKey && s.numero === numero)) }
        : c,
    )
  }

  const seriesDeHoje = carga.tipo === 'pronto' ? carga.series : []

  if (!treino || !diaDoTreino) {
    return (
      <header>
        <h1 className="page-title">Treino</h1>
        <p className="page-lead">Ainda não há nenhum treino no teu plano.</p>
      </header>
    )
  }

  return (
    <>
      <header>
        <h1 className="page-title">
          {treinoDeHoje ? 'Treino de hoje' : `Próximo treino: ${nomeCompleto(diaDoTreino)}`}
        </h1>
        <p className="page-lead">{treino.foco}</p>
      </header>

      {treinoDeHoje ? null : (
        <p className="muted">
          Hoje é dia de descanso. Se treinares na mesma, regista as séries aqui: contam como treino de hoje.
        </p>
      )}

      {carga.tipo === 'a-carregar' ? (
        <p className="muted" role="status">
          A carregar os teus registos…
        </p>
      ) : null}

      {carga.tipo === 'erro' ? (
        <>
          <p className="alert alert--error" role="alert">
            {carga.erro}
          </p>
          <button type="button" className="btn" onClick={() => setTentativa((n) => n + 1)}>
            Tentar outra vez
          </button>
        </>
      ) : null}

      {terminadoEm !== null ? (
        <ResumoDoTreino
          series={seriesDeHoje}
          proprios={plano.proprios}
          inicio={lerInicio(localStorage, hojeIso)}
          fim={terminadoEm}
          aoFechar={() => setTerminadoEm(null)}
        />
      ) : null}

      {aTrocar && acoes && aTrocar.id ? (
        <AdicionarDaBiblioteca
          nomeDoDia={nomeCompleto(diaDoTreino)}
          jaNoDia={new Set(chaves)}
          aTrocar={{
            nome: nomeDoExercicio(aTrocar.exercicioKey, plano.proprios),
            grupo: exercicioPorKey(aTrocar.exercicioKey)?.grupo ?? plano.proprios?.[aTrocar.exercicioKey]?.grupo ?? null,
          }}
          aoAdicionar={(chave, parametros) => acoes.trocarExercicioDoPlano(aTrocar.id as string, chave, parametros)}
          aoCancelar={() => setATrocar(null)}
        />
      ) : null}

      {carga.tipo === 'pronto' && !aTrocar ? (
        <ul className="fav-list" aria-label="Exercícios">
          {treino.exercicios.map((e, indice) => (
            <ExercicioCartao
              key={e.exercicioKey}
              exercicio={e}
              nomeDia={treino.nome}
              aberto={aberto === e.exercicioKey}
              aoAlternar={() => setAberto(aberto === e.exercicioKey ? null : e.exercicioKey)}
              guardadas={carga.series.filter((s) => s.exercicioKey === e.exercicioKey)}
              historico={carga.historico.filter((p) => p.exercicioKey === e.exercicioKey)}
              hojeIso={hojeIso}
              proprios={plano.proprios}
              aoGuardada={guardouSerie}
              aoApagada={apagouSerie}
              ultimoDoDia={treino.exercicios.length <= 1}
              ultimasSeries={ultimas.filter((s) => s.exercicioKey === e.exercicioKey)}
              notaDeHoje={notasDeHoje ? (notasDeHoje.find((n) => n.exercicioKey === e.exercicioKey)?.texto ?? '') : null}
              ultimaNota={ultimasNotas.find((n) => n.exercicioKey === e.exercicioKey)}
              podeSubir={indice > 0}
              podeDescer={indice < treino.exercicios.length - 1}
              {...(acoes && e.id ? { aoRemover: () => acoes.removerExercicioDoPlano(e.id as string) } : {})}
              {...(acoes && e.id
                ? {
                    aoAtualizar: (p: ParametrosExercicio) => acoes.atualizarExercicioDoPlano(e.id as string, p),
                    aoTrocar: () => setATrocar(e),
                  }
                : {})}
              {...(acoes && treino.id && treino.exercicios.every((x) => x.id)
                ? {
                    aoMover: (delta: -1 | 1) => {
                      const ids = treino.exercicios.map((x) => x.id as string)
                      const outro = indice + delta
                      const a = ids[indice]
                      const b = ids[outro]
                      if (a === undefined || b === undefined) return Promise.resolve({ ok: true, valor: null } as const)
                      ids[indice] = b
                      ids[outro] = a
                      return acoes.reordenarExerciciosDoDia(treino.id as string, ids)
                    },
                  }
                : {})}
            />
          ))}
        </ul>
      ) : null}

      {seriesDeHoje.length > 0 && terminadoEm === null ? (
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            descanso.saltar()
            setTerminadoEm(Date.now())
          }}
        >
          Terminar treino
        </button>
      ) : null}

      {acoes && treino.id && !aTrocar ? (
        aAdicionar ? (
          <ExercicioProprioForm
            nomeDoDia={nomeCompleto(diaDoTreino)}
            aoGuardar={(exercicio) => acoes.adicionarExercicioProprio(treino.id as string, exercicio)}
            aoCancelar={() => setAAdicionar(false)}
          />
        ) : aAdicionarDaBiblioteca ? (
          <AdicionarDaBiblioteca
            nomeDoDia={nomeCompleto(diaDoTreino)}
            jaNoDia={new Set(chaves)}
            aoAdicionar={(chave, parametros) => acoes.adicionarExercicioDaBiblioteca(treino.id as string, chave, parametros)}
            aoCancelar={() => setAAdicionarDaBiblioteca(false)}
          />
        ) : (
          <>
            <button type="button" className="btn" onClick={() => setAAdicionarDaBiblioteca(true)}>
              Adicionar da biblioteca
            </button>
            <button type="button" className="btn" onClick={() => setAAdicionar(true)}>
              Adicionar exercício meu
            </button>
          </>
        )
      ) : null}

      <CalculadoraDeDiscos />
    </>
  )
}
