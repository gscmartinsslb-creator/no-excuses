import { Dumbbell, HeartPulse, House, Quote, Trophy, Utensils } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const SEPARADORES = [
  { para: '/', nome: 'Hoje', Icone: House, exato: true },
  { para: '/treino', nome: 'Treino', Icone: Dumbbell, exato: false },
  { para: '/comida', nome: 'Comida', Icone: Utensils, exato: false },
  { para: '/bem-estar', nome: 'Bem-estar', Icone: HeartPulse, exato: false },
  { para: '/motivacao', nome: 'Motivação', Icone: Quote, exato: false },
  { para: '/conquistas', nome: 'Conquistas', Icone: Trophy, exato: false },
] as const

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {SEPARADORES.map(({ para, nome, Icone, exato }) => (
        <NavLink key={para} to={para} end={exato} className="tab">
          <Icone size={22} aria-hidden="true" />
          <span>{nome}</span>
        </NavLink>
      ))}
    </nav>
  )
}
