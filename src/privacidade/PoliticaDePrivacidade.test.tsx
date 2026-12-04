import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PoliticaDePrivacidade } from './PoliticaDePrivacidade'

/* A política tem de refletir o que a app faz: cada serviço externo novo entra aqui. */
describe('política de privacidade', () => {
  it('explica para onde vão as sugestões e que o texto não fica na base de dados', () => {
    render(<PoliticaDePrivacidade />)
    expect(screen.getByText(/Google \(Gmail\), só se enviares uma sugestão ou um erro/)).toBeInTheDocument()
    expect(screen.getByText(/guardamos só a hora de cada envio/)).toBeInTheDocument()
  })
})
