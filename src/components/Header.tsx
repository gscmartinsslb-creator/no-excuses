import { Dumbbell } from 'lucide-react'
import { useDemo } from '../state/demo'
import { Chip } from './Chip'
import { textoStreak } from '../lib/texto'

export function Header() {
  const { streak } = useDemo()
  return (
    <header className="topbar">
      <span className="wordmark">
        <span className="wordmark-mark" aria-hidden="true">
          <Dumbbell size={16} strokeWidth={2.5} />
        </span>
        No Excuses
      </span>
      <Chip>
        <span aria-hidden="true">🔥 {streak}</span>
        <span className="sr-only">{textoStreak(streak)}</span>
      </Chip>
    </header>
  )
}
