import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { TabBar } from './components/TabBar'
import { Conquistas } from './pages/Conquistas'
import { Hoje } from './pages/Hoje'
import { Motivacao } from './pages/Motivacao'
import { Treino } from './pages/Treino'
import { DemoProvider } from './state/demo'

const TITULOS: Readonly<Record<string, string>> = {
  '/': 'Hoje',
  '/treino': 'Treino',
  '/motivacao': 'Motivação',
  '/conquistas': 'Conquistas',
}

/** Atualiza o título do separador e volta ao topo quando mudas de ecrã. */
function useMudancaDeEcra() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = `${TITULOS[pathname] ?? 'No Excuses'} · No Excuses`
    window.scrollTo(0, 0)
  }, [pathname])
}

/** `hoje` existe para os testes poderem simular um dia da semana. */
export default function App({ hoje }: { hoje?: Date }) {
  const data = hoje ?? new Date()
  useMudancaDeEcra()

  return (
    <DemoProvider>
      <div className="app">
        <Header />
        <main className="main">
          <Routes>
            <Route path="/" element={<Hoje hoje={data} />} />
            <Route path="/treino" element={<Treino hoje={data} />} />
            <Route path="/motivacao" element={<Motivacao hoje={data} />} />
            <Route path="/conquistas" element={<Conquistas />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <TabBar />
      </div>
    </DemoProvider>
  )
}
