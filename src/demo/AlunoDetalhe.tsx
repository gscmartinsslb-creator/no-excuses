import { useMemo, useState, type ReactNode } from 'react'
import { GraficoSemanas } from '../components/GraficoSemanas'
import { ProgressChart } from '../components/ProgressChart'
import { diasEntre } from '../lib/datas'
import { analisarAluno, exerciciosDoAluno, pontosDeForca, totalDeSeries, volumeDoTreino } from './analise'
import type { AlunoDemo } from './gerador'

export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export function textoUltimoTreino(dias: number | null): string {
  if (dias === null) return 'nunca'
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'ontem'
  return `há ${dias} dias`
}

const ABAS = ['Resumo', 'Treinos', 'Força', 'Corpo e sono', 'Comida'] as const
type Aba = (typeof ABAS)[number]

const ROTULO_ALERTA = { atencao: 'Atenção', info: 'Nota', positivo: 'Boa notícia' } as const

function Tabela({ legenda, children }: { legenda: string; children: ReactNode }) {
  return (
    <div className="demo-rolar" role="region" aria-label={legenda} tabIndex={0}>
      <table className="demo-tabela">
        <caption className="sr-only">{legenda}</caption>
        {children}
      </table>
    </div>
  )
}

export function AlunoDetalhe({ aluno, hoje, onVoltar }: { aluno: AlunoDemo; hoje: string; onVoltar: () => void }) {
  const [aba, setAba] = useState<Aba>('Resumo')
  const analise = useMemo(() => analisarAluno(aluno, hoje), [aluno, hoje])

  return (
    <section aria-labelledby="demo-aluno-titulo" className="demo-detalhe">
      <button type="button" className="btn btn--ghost demo-voltar" onClick={onVoltar}>
        ← Voltar aos alunos
      </button>
      <h1 id="demo-aluno-titulo" className="page-title">
        {aluno.nome}
      </h1>
      <p className="page-lead">
        {aluno.idade} anos · {aluno.objetivo} · {aluno.nivel} · meta de {aluno.metaSemanal} treinos por semana
      </p>

      <div className="demo-abas" role="group" aria-label="Secções do aluno">
        {ABAS.map((nome) => (
          <button key={nome} type="button" className="btn" aria-pressed={aba === nome} onClick={() => setAba(nome)}>
            {nome}
          </button>
        ))}
      </div>

      {aba === 'Resumo' ? <Resumo aluno={aluno} analise={analise} /> : null}
      {aba === 'Treinos' ? <Treinos aluno={aluno} /> : null}
      {aba === 'Força' ? <Forca aluno={aluno} analise={analise} /> : null}
      {aba === 'Corpo e sono' ? <CorpoESono aluno={aluno} analise={analise} /> : null}
      {aba === 'Comida' ? <Comida aluno={aluno} analise={analise} /> : null}
    </section>
  )
}

type Analise = ReturnType<typeof analisarAluno>

function Resumo({ aluno, analise }: { aluno: AlunoDemo; analise: Analise }) {
  const sem = analise.streak.semanaAtual
  return (
    <div className="demo-bloco">
      <dl className="demo-numeros">
        <div>
          <dt>Treinos seguidos</dt>
          <dd>{analise.streak.streak}</dd>
        </div>
        <div>
          <dt>Esta semana</dt>
          <dd>
            {sem.feitos}/{sem.meta}
          </dd>
        </div>
        <div>
          <dt>Adesão (4 semanas)</dt>
          <dd>{analise.adesao4}%</dd>
        </div>
        <div>
          <dt>Último treino</dt>
          <dd>{textoUltimoTreino(analise.diasSemTreinar)}</dd>
        </div>
        <div>
          <dt>Treinos registados</dt>
          <dd>{analise.totalTreinos}</dd>
        </div>
        <div>
          <dt>Recordes (4 semanas)</dt>
          <dd>{analise.recordesRecentes}</dd>
        </div>
      </dl>

      <p className="demo-foco">
        <strong>Para estudar: </strong>
        {aluno.foco}
      </p>

      <h2 className="section-title">O que os dados mostram</h2>
      {analise.alertas.length === 0 ? (
        <p className="muted">Nada de especial a assinalar.</p>
      ) : (
        <ul className="demo-avisos" aria-label="Avisos sobre o aluno">
          {analise.alertas.map((a) => (
            <li key={a.texto} className={`demo-aviso demo-aviso--${a.tipo}`}>
              <strong>
                {ROTULO_ALERTA[a.tipo]} · {a.area}
              </strong>
              <span>{a.texto}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">Treinos por semana</h2>
      <GraficoSemanas semanas={analise.semanas} meta={aluno.metaSemanal} />
    </div>
  )
}

function Treinos({ aluno }: { aluno: AlunoDemo }) {
  const sessoes = useMemo(() => [...aluno.treinos].sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 12), [aluno])
  const [escolhida, setEscolhida] = useState(sessoes[0]?.data ?? '')
  const sessao = sessoes.find((s) => s.data === escolhida) ?? sessoes[0]

  if (!sessao) return <p className="muted">Ainda sem treinos registados.</p>
  return (
    <div className="demo-bloco">
      <Tabela legenda="Últimos treinos registados">
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Treino</th>
            <th scope="col">Séries</th>
            <th scope="col">Volume (kg)</th>
            <th scope="col">Duração</th>
          </tr>
        </thead>
        <tbody>
          {sessoes.map((t) => (
            <tr key={t.data}>
              <th scope="row">{ddmm(t.data)}</th>
              <td>{t.nome}</td>
              <td>{totalDeSeries(t)}</td>
              <td>{Math.round(volumeDoTreino(t)).toLocaleString('pt-PT')}</td>
              <td>{t.duracaoMin} min</td>
            </tr>
          ))}
        </tbody>
      </Tabela>

      <label className="demo-campo">
        Ver as séries do treino de
        <select value={sessao.data} onChange={(e) => setEscolhida(e.target.value)}>
          {sessoes.map((t) => (
            <option key={t.data} value={t.data}>
              {ddmm(t.data)} · {t.nome}
            </option>
          ))}
        </select>
      </label>
      <Tabela legenda={`Séries do treino de ${ddmm(sessao.data)}`}>
        <thead>
          <tr>
            <th scope="col">Exercício</th>
            <th scope="col">Séries (repetições × kg)</th>
          </tr>
        </thead>
        <tbody>
          {sessao.exercicios.map((e) => (
            <tr key={e.chave}>
              <th scope="row">{e.nome}</th>
              <td>{e.series.map((s) => `${s.reps} × ${s.kg}`).join(' · ')}</td>
            </tr>
          ))}
        </tbody>
      </Tabela>
    </div>
  )
}

function Forca({ aluno, analise }: { aluno: AlunoDemo; analise: Analise }) {
  const exercicios = useMemo(() => exerciciosDoAluno(aluno), [aluno])
  const [chave, setChave] = useState(exercicios[0]?.chave ?? '')
  const nome = exercicios.find((e) => e.chave === chave)?.nome ?? ''
  const pontos = useMemo(() => pontosDeForca(aluno).filter((p) => p.exercicioKey === chave), [aluno, chave])
  const datasDeRecorde = new Set(analise.recordes.filter((r) => r.exercicioKey === chave).map((r) => r.data))

  return (
    <div className="demo-bloco">
      <label className="demo-campo">
        Exercício
        <select value={chave} onChange={(e) => setChave(e.target.value)}>
          {exercicios.map((e) => (
            <option key={e.chave} value={e.chave}>
              {e.nome}
            </option>
          ))}
        </select>
      </label>
      <ProgressChart
        pontos={pontos.map((p) => ({ data: p.data, valor: p.pesoKg, recorde: datasDeRecorde.has(p.data) }))}
        unidade="kg"
        descricao={`Melhor carga em ${nome}, treino a treino. Os pontos a laranja são recordes.`}
      />
      <Tabela legenda={`Melhor série de ${nome} em cada treino`}>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Melhor série</th>
            <th scope="col">Recorde?</th>
          </tr>
        </thead>
        <tbody>
          {[...pontos].reverse().map((p) => (
            <tr key={p.data}>
              <th scope="row">{ddmm(p.data)}</th>
              <td>
                {p.reps} × {p.pesoKg} kg
              </td>
              <td>{datasDeRecorde.has(p.data) ? 'Sim' : '—'}</td>
            </tr>
          ))}
        </tbody>
      </Tabela>
    </div>
  )
}

function CorpoESono({ aluno, analise }: { aluno: AlunoDemo; analise: Analise }) {
  const diasTreinados = new Set(aluno.treinos.map((t) => t.data))
  const ultimos7 = aluno.sono.slice(-7)
  const primeiro = aluno.peso[0]
  const ultimo = aluno.peso[aluno.peso.length - 1]
  const variacao = primeiro && ultimo ? Math.round((ultimo.kg - primeiro.kg) * 10) / 10 : 0
  const semanas = primeiro && ultimo ? Math.max(1, Math.round(diasEntre(primeiro.data, ultimo.data) / 7)) : 0

  return (
    <div className="demo-bloco">
      <h2 className="section-title">Peso</h2>
      <p className="muted">
        {variacao === 0
          ? 'Peso estável.'
          : `${variacao > 0 ? '+' : '−'}${Math.abs(variacao).toLocaleString('pt-PT')} kg em ${semanas} semanas.`}{' '}
        Uma pesagem por semana.
      </p>
      <ProgressChart
        pontos={aluno.peso.map((p) => ({ data: p.data, valor: p.kg }))}
        unidade="kg"
        descricao={`Peso corporal de ${aluno.nome}, semana a semana.`}
      />

      <h2 className="section-title">Sono</h2>
      <p className="muted">Média dos últimos 14 dias: {analise.mediaSono14.toLocaleString('pt-PT')} h por noite.</p>
      <ProgressChart
        pontos={aluno.sono.map((s) => ({ data: s.data, valor: s.horas }))}
        unidade="h"
        descricao={`Horas de sono de ${aluno.nome} nos últimos 30 dias.`}
      />

      <h2 className="section-title">Últimos 7 dias: sono, energia e humor</h2>
      <Tabela legenda="Sono, energia, humor e treino nos últimos 7 dias">
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Sono (h)</th>
            <th scope="col">Qualidade (1-5)</th>
            <th scope="col">Energia (1-5)</th>
            <th scope="col">Humor (1-5)</th>
            <th scope="col">Treinou</th>
          </tr>
        </thead>
        <tbody>
          {[...ultimos7].reverse().map((s) => {
            const bem = aluno.bemEstar.find((b) => b.data === s.data)
            return (
              <tr key={s.data}>
                <th scope="row">{ddmm(s.data)}</th>
                <td>{s.horas.toLocaleString('pt-PT')}</td>
                <td>{s.qualidade}</td>
                <td>{bem?.energia ?? '—'}</td>
                <td>{bem?.humor ?? '—'}</td>
                <td>{diasTreinados.has(s.data) ? 'Sim' : 'Não'}</td>
              </tr>
            )
          })}
        </tbody>
      </Tabela>
      <p className="muted">Estes números mostram padrões, não causas: serve para perguntar ao aluno.</p>
    </div>
  )
}

function Comida({ aluno, analise }: { aluno: AlunoDemo; analise: Analise }) {
  const ultimos7 = aluno.comida.slice(-7)
  const diasComProteina = ultimos7.filter((c) => c.proteina >= aluno.metasComida.proteina * 0.9).length
  return (
    <div className="demo-bloco">
      <dl className="demo-numeros">
        <div>
          <dt>Calorias (média 7 dias)</dt>
          <dd>
            {analise.mediaKcal7} / {aluno.metasComida.kcal}
          </dd>
        </div>
        <div>
          <dt>Proteína (média 7 dias)</dt>
          <dd>
            {analise.mediaProteina7} / {aluno.metasComida.proteina} g
          </dd>
        </div>
        <div>
          <dt>Dias perto da meta de proteína</dt>
          <dd>{diasComProteina}/7</dd>
        </div>
      </dl>
      <Tabela legenda="Calorias e proteína nos últimos 7 dias">
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Calorias</th>
            <th scope="col">Proteína (g)</th>
            <th scope="col">Proteína vs meta</th>
          </tr>
        </thead>
        <tbody>
          {[...ultimos7].reverse().map((c) => (
            <tr key={c.data}>
              <th scope="row">{ddmm(c.data)}</th>
              <td>{c.kcal}</td>
              <td>{c.proteina}</td>
              <td>{Math.round((c.proteina / aluno.metasComida.proteina) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </Tabela>
      <p className="muted">Calorias e proteína são aproximações registadas pelo aluno.</p>
    </div>
  )
}
