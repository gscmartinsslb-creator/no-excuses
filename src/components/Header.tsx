import { Dumbbell, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { textoStreak } from '../lib/texto'
import { useProgresso } from '../progresso/contexto'
import { Chip } from './Chip'

export function Header() {
  const { resumo } = useProgresso()
  return (
    <header className="topbar">
      <span className="wordmark">
        <span className="wordmark-mark" aria-hidden="true">
          <Dumbbell size={16} strokeWidth={2.5} />
        </span>
        No Excuses
      </span>
      <span className="topbar-acoes">
        <Chip>
          <span aria-hidden="true">
            {resumo.semanaAtual.pausada ? '⏸' : '🔥'} {resumo.streak}
          </span>
          <span className="sr-only">
            {textoStreak(resumo.streak)}
            {resumo.semanaAtual.pausada ? ' (semana de pausa: o streak está congelado)' : ''}
          </span>
        </Chip>
        <Link to="/definicoes" className="topbar-definicoes" aria-label="Definições" title="Definições">
          <Settings size={20} aria-hidden="true" />
        </Link>
      </span>
    </header>
  )
}
