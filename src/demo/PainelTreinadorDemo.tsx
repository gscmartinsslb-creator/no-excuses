import { Dumbbell } from 'lucide-react'
import { useMemo, useState } from 'react'
import { dataIsoLisboa } from '../lib/datas'
import { analisarAluno } from './analise'
import { AlunoDetalhe, textoUltimoTreino } from './AlunoDetalhe'
import { gerarAlunosDemo } from './gerador'
import './demo.css'

type Filtro = 'todos' | 'atencao'

/**
 * Demonstração do painel do treinador: 6 alunos FICTÍCIOS, tudo a correr no próprio browser (sem conta, sem base
 * de dados, sem pedidos à internet). O painel real, com alunos de verdade e só com o consentimento deles, está em
 * construção: aqui o treinador vê como será.
 */
export function PainelTreinadorDemo({ onSair, hoje = dataIsoLisboa(new Date()) }: { onSair: () => void; hoje?: string }) {
  const alunos = useMemo(() => gerarAlunosDemo(hoje), [hoje])
  const analises = useMemo(() => new Map(alunos.map((a) => [a.id, analisarAluno(a, hoje)])), [alunos, hoje])
  const [aberto, setAberto] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')

  const aluno = alunos.find((a) => a.id === aberto)
  const precisam = alunos.filter((a) => analises.get(a.id)?.precisaAtencao).length
  const visiveis = filtro === 'atencao' ? alunos.filter((a) => analises.get(a.id)?.precisaAtencao) : alunos

  return (
    <div className="demo">
      <div className="demo-miolo">
        <header className="demo-topo">
          <span className="wordmark">
            <span className="wordmark-mark" aria-hidden="true">
              <Dumbbell size={16} strokeWidth={2.5} />
            </span>
            No Excuses
          </span>
          <button type="button" className="btn" onClick={onSair}>
            Sair da demonstração
          </button>
        </header>

        <p className="demo-faixa" role="note">
          <strong>Demonstração com dados inventados.</strong> Os 6 alunos não existem. O painel real, com os teus
          alunos e só com o consentimento deles, está em construção.
        </p>

        {aluno ? (
          <AlunoDetalhe aluno={aluno} hoje={hoje} onVoltar={() => setAberto(null)} />
        ) : (
          <main>
            <h1 className="page-title">Os teus alunos</h1>
            <p className="page-lead">
              {alunos.length} alunos · {precisam} {precisam === 1 ? 'precisa' : 'precisam'} de atenção
            </p>

            <div className="demo-abas" role="group" aria-label="Filtrar alunos">
              <button type="button" className="btn" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>
                Todos
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={filtro === 'atencao'}
                onClick={() => setFiltro('atencao')}
              >
                Precisam de atenção
              </button>
            </div>

            <div className="demo-rolar" role="region" aria-label="Lista de alunos" tabIndex={0}>
              <table className="demo-tabela demo-tabela--alunos">
                <caption className="sr-only">Os alunos, com a semana, o streak e a adesão de cada um</caption>
                <thead>
                  <tr>
                    <th scope="col">Aluno</th>
                    <th scope="col">Esta semana</th>
                    <th scope="col">Treinos seguidos</th>
                    <th scope="col">Adesão (4 sem.)</th>
                    <th scope="col">Último treino</th>
                    <th scope="col">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((a) => {
                    const an = analises.get(a.id)!
                    const estado = an.precisaAtencao ? 'Precisa de atenção' : an.recordesRecentes >= 2 ? 'A evoluir bem' : 'Em dia'
                    return (
                      <tr key={a.id}>
                        <th scope="row">
                          <button type="button" className="demo-aluno" onClick={() => setAberto(a.id)}>
                            {a.nome}
                          </button>
                          <span className="muted demo-objetivo">{a.objetivo}</span>
                        </th>
                        <td>
                          {an.streak.semanaAtual.feitos}/{an.streak.semanaAtual.meta}
                        </td>
                        <td>{an.streak.streak}</td>
                        <td>{an.adesao4}%</td>
                        <td>{textoUltimoTreino(an.diasSemTreinar)}</td>
                        <td>
                          <span className={`demo-estado ${an.precisaAtencao ? 'demo-estado--atencao' : ''}`}>{estado}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="muted demo-dica">Toca no nome de um aluno para ver treinos, força, sono, corpo e comida.</p>
          </main>
        )}
      </div>
    </div>
  )
}
