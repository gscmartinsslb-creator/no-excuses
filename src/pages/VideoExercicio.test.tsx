import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { VideoExercicio } from './VideoExercicio'

describe('VideoExercicio', () => {
  const video = { id: 'dQw4w9WgXcQ', titulo: 'Supino', canal: 'Um canal' }

  it('não carrega nada do YouTube até a pessoa tocar em "Ver vídeo"', () => {
    const { container } = render(<VideoExercicio video={video} nomeDoExercicio="Supino plano" />)
    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeInTheDocument()
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('ao tocar, carrega o vídeo no domínio sem cookies, com um título acessível', async () => {
    const user = userEvent.setup()
    render(<VideoExercicio video={video} nomeDoExercicio="Supino plano" />)
    await user.click(screen.getByRole('button', { name: 'Ver vídeo' }))

    const quadro = screen.getByTitle('Vídeo: Supino plano')
    expect(quadro.tagName).toBe('IFRAME')
    expect(quadro).toHaveAttribute('src', expect.stringMatching(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/))
    expect(quadro).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
    expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull()
  })

  it('oferece abrir no YouTube, num separador novo e sem ligar a janela de origem', async () => {
    const user = userEvent.setup()
    render(<VideoExercicio video={video} nomeDoExercicio="Supino plano" />)
    await user.click(screen.getByRole('button', { name: 'Ver vídeo' }))

    const ligacao = screen.getByRole('link', { name: /Abrir no YouTube/ })
    expect(ligacao).toHaveAttribute('href', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(ligacao).toHaveAttribute('target', '_blank')
    expect(ligacao).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(screen.getByText(/Um canal/)).toBeInTheDocument()
  })

  it('sem canal conhecido (vídeo próprio) não escreve "undefined"', async () => {
    const user = userEvent.setup()
    render(<VideoExercicio video={{ id: 'dQw4w9WgXcQ' }} nomeDoExercicio="Remada no TRX" />)
    await user.click(screen.getByRole('button', { name: 'Ver vídeo' }))
    expect(screen.queryByText(/undefined/)).toBeNull()
    expect(screen.getByText(/Vídeo do YouTube/)).toBeInTheDocument()
  })
})
