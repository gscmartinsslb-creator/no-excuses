import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { TabBar } from '../components/TabBar'
import { reabrirVisita, visitaJaVista } from './estado'
import { PASSOS } from './passos'
import { VisitaGuiada } from './VisitaGuiada'

function Local() {
  return <p data-testid="local">{useLocation().pathname}</p>
}

function abrir() {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <TabBar />
              <Local />
              <VisitaGuiada />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  return user
}

beforeEach(() => {
  localStorage.removeItem('no-excuses:visita-guiada') // estes testes querem a visita por ver
})

describe('visita guiada', () => {
  it('abre na primeira vez, no primeiro passo', () => {
    abrir()
    const janela = screen.getByRole('dialog', { name: 'Hoje' })
    expect(janela).toHaveTextContent(`passo 1 de ${PASSOS.length}`)
    expect(screen.queryByRole('button', { name: 'Anterior' })).not.toBeInTheDocument()
  })

  it('cada passo leva ao ecrã que explica e põe o separador em destaque', async () => {
    const user = abrir()
    for (const [i, passo] of PASSOS.entries()) {
      expect(screen.getByRole('dialog', { name: passo.titulo })).toBeInTheDocument()
      expect(screen.getByTestId('local')).toHaveTextContent(passo.rota)
      expect(document.body.dataset.visita).toBe(passo.rota)
      if (i < PASSOS.length - 1) await user.click(screen.getByRole('button', { name: 'Seguinte' }))
    }
  })

  it('o último passo tem «Começar», não tem «Saltar», e termina guardando que foi vista', async () => {
    const user = abrir()
    for (let i = 0; i < PASSOS.length - 1; i++) await user.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(screen.queryByRole('button', { name: 'Saltar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Começar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(visitaJaVista()).toBe(true)
    expect(screen.getByTestId('local')).toHaveTextContent('/')
    expect(document.body.dataset.visita).toBeUndefined()
  })

  it('«Saltar» fecha e guarda que foi vista', async () => {
    const user = abrir()
    await user.click(screen.getByRole('button', { name: 'Seguinte' }))
    await user.click(screen.getByRole('button', { name: 'Saltar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(visitaJaVista()).toBe(true)
  })

  it('«Anterior» volta um passo', async () => {
    const user = abrir()
    await user.click(screen.getByRole('button', { name: 'Seguinte' }))
    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(screen.getByRole('dialog', { name: 'Hoje' })).toBeInTheDocument()
  })

  it('a tecla Escape fecha', async () => {
    const user = abrir()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(visitaJaVista()).toBe(true)
  })

  it('o foco vai para o botão principal em cada passo', async () => {
    const user = abrir()
    expect(screen.getByRole('button', { name: 'Seguinte' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(screen.getByRole('button', { name: 'Seguinte' })).toHaveFocus()
  })

  it('não aparece se já foi vista', () => {
    localStorage.setItem('no-excuses:visita-guiada', '1')
    abrir()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('volta a abrir quando se pede para rever, a partir do primeiro passo', async () => {
    localStorage.setItem('no-excuses:visita-guiada', '1')
    const user = abrir()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await Promise.resolve()
    reabrirVisita()
    expect(await screen.findByRole('dialog', { name: 'Hoje' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
  })
})
