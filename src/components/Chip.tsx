import type { ReactNode } from 'react'

type Props = {
  tone?: 'amber' | 'neutral'
  children: ReactNode
}

export function Chip({ tone = 'amber', children }: Props) {
  return <span className={tone === 'neutral' ? 'chip chip--neutral' : 'chip'}>{children}</span>
}
