import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PoliticaDePrivacidade } from './PoliticaDePrivacidade'

/* A política tem de refletir o que a app faz: cada serviço externo novo entra aqui. */
describe('política de privacidade', () => {
  it('diz que as sugestões ficam guardadas com a conta e já não vão por email', () => {
    render(<PoliticaDePrivacidade />)
    expect(screen.getByText(/Sugestões e erros que envias: o texto/)).toBeInTheDocument()
    expect(screen.getByText(/Ficam guardados com a tua conta/)).toBeInTheDocument()
    expect(screen.queryByText(/Gmail/)).not.toBeInTheDocument()
  })
})
