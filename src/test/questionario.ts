import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

const continuar = () => screen.getByRole('button', { name: 'Continuar' })

type Escolhas = {
  objetivo?: RegExp
  nivel?: RegExp
  dias?: string
  equipamento?: RegExp
  duracao?: RegExp
}

/** Responde ao questionário até chegar à revisão, saltando o passo do corpo. */
export async function responderQuestionario(user: UserEvent, escolhas: Escolhas = {}) {
  await user.click(screen.getByRole('radio', { name: escolhas.objetivo ?? /Ganhar músculo/ }))
  await user.click(continuar())
  await user.click(screen.getByRole('radio', { name: escolhas.nivel ?? /Intermédio/ }))
  await user.click(continuar())
  await user.click(screen.getByRole('radio', { name: escolhas.dias ?? '2' }))
  await user.click(continuar())
  await user.click(screen.getByRole('radio', { name: escolhas.equipamento ?? /Ginásio completo/ }))
  await user.click(continuar())
  await user.click(screen.getByRole('radio', { name: escolhas.duracao ?? /6 exercícios/ }))
  await user.click(continuar())
  await user.click(screen.getByRole('button', { name: 'Saltar este passo' }))
  await user.click(continuar())
}
