import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AvisoSemLigacao } from './components/AvisoSemLigacao'
import { Header } from './components/Header'
import { TabBar } from './components/TabBar'
import { dataIsoLisboa } from './lib/datas'
import { useHoje } from './lib/useHoje'
import { useSincronizarLembretes } from './lembretes/sincronizar'
import { BemEstar } from './pages/BemEstar'
import { Comida } from './pages/Comida'
import { Conquistas } from './pages/Conquistas'
import { Definicoes } from './pages/Definicoes'
import { Hoje } from './pages/Hoje'
import { Motivacao } from './pages/Motivacao'
import { Treino } from './pages/Treino'
import { usePlano } from './plano/contexto'
import { QuestionarioMudarPlano } from './plano/QuestionarioMudarPlano'
import { ProgressoProvider } from './progresso/ProgressoProvider'
import { DescansoProvider } from './treino/DescansoProvider'
import { TemporizadorDescanso } from './treino/TemporizadorDescanso'
import { VisitaGuiada } from './visita/VisitaGuiada'

const TITULOS: Readonly<Record<string, string>> = {
  '/': 'Hoje',
  '/treino': 'Treino',
  '/comida': 'Comida',
  '/bem-estar': 'Bem-estar',
  '/motivacao': 'Motivação',
  '/conquistas': 'Conquistas',
  '/definicoes': 'Definições',
  '/mudar-plano': 'Mudar o meu plano',
}

/** Atualiza o título do separador e volta ao topo quando mudas de ecrã. */
function useMudancaDeEcra() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = `${TITULOS[pathname] ?? 'No Excuses'} · No Excuses`
    window.scrollTo(0, 0)
  }, [pathname])
}

/**
 * `hoje` e `inicio` existem para os testes poderem simular um dia e uma data de arranque.
 * Na app real, `hoje` acompanha o relógio (muda sozinho à meia-noite de Lisboa).
 */
export default function App({ hoje: hojeFixo, inicio }: { hoje?: Date; inicio?: string }) {
  const data = useHoje(hojeFixo)
  const plano = usePlano()
  const hojeIso = dataIsoLisboa(data)
  useMudancaDeEcra()
  useSincronizarLembretes()

  return (
    <ProgressoProvider hoje={hojeIso} meta={plano.diasPorSemana} inicio={inicio ?? hojeIso}>
      <DescansoProvider>
      <div className="app">
        <Header />
        <AvisoSemLigacao />
        <main className="main">
          <Routes>
            <Route path="/" element={<Hoje hoje={data} />} />
            <Route path="/treino" element={<Treino hoje={data} />} />
            <Route path="/comida" element={<Comida hoje={data} />} />
            <Route path="/bem-estar" element={<BemEstar hoje={data} />} />
            <Route path="/motivacao" element={<Motivacao hoje={data} />} />
            <Route path="/conquistas" element={<Conquistas />} />
            <Route path="/definicoes" element={<Definicoes />} />
            <Route path="/mudar-plano" element={<QuestionarioMudarPlano />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <TemporizadorDescanso />
        <TabBar />
        <VisitaGuiada />
      </div>
      </DescansoProvider>
    </ProgressoProvider>
  )
}
