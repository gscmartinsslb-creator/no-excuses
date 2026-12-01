import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SuporteDeCamara } from '../nutricao/camara'
import { LeitorDeCodigo } from './LeitorDeCodigo'

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  vi.useRealTimers()
})

function camaraFalsa(leituras: string[][] = [], falhaAoAbrir?: Error) {
  const parar = vi.fn()
  const fluxo = { getTracks: () => [{ stop: parar }] } as unknown as MediaStream
  const detetar = vi.fn(async () => leituras.shift() ?? [])
  const suporte: SuporteDeCamara = {
    abrirCamara: vi.fn(async () => {
      if (falhaAoAbrir) throw falhaAoAbrir
      return fluxo
    }),
    detetar,
  }
  return { suporte, parar, detetar }
}

function abrir(o: { suporte?: SuporteDeCamara | null; erro?: string; aOcupar?: boolean } = {}) {
  const aoLer = vi.fn()
  const aoCancelar = vi.fn()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const vista = render(
    <LeitorDeCodigo aoLer={aoLer} aoCancelar={aoCancelar} suporte={o.suporte === undefined ? null : o.suporte}
      {...(o.erro ? { erro: o.erro } : {})} {...(o.aOcupar ? { aOcupar: true } : {})} />,
  )
  return { user, aoLer, aoCancelar, ...vista }
}

const passar = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe('código escrito', () => {
  it('sem câmara no browser, explica e deixa escrever', () => {
    abrir()
    expect(screen.getByText(/não consegue ler códigos com a câmara/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir a câmara' })).not.toBeInTheDocument()
  })

  it('um código válido (com espaços) é entregue uma só vez, só com números', async () => {
    const { user, aoLer } = abrir()
    await user.type(screen.getByLabelText('Ou escreve o código'), '5601 0099 69135')
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(aoLer).toHaveBeenCalledExactlyOnceWith('5601009969135')
  })

  it.each([['123'], ['abcdefgh'], ['12345678901234567'], ['']])('o código %j é recusado com uma mensagem', async (texto) => {
    const { user, aoLer } = abrir()
    if (texto) await user.type(screen.getByLabelText('Ou escreve o código'), texto)
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(screen.getByText('O código tem entre 8 e 14 números.')).toBeInTheDocument()
    expect(aoLer).not.toHaveBeenCalled()
  })

  it('mostra o erro que vem de fora e deixa tentar outro código', async () => {
    const { user, aoLer } = abrir({ erro: 'Não encontrámos este código no Open Food Facts. Escreve os valores à mão.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Não encontrámos este código')
    await user.type(screen.getByLabelText('Ou escreve o código'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    await user.click(screen.getByRole('button', { name: 'Procurar código' }))
    expect(aoLer).toHaveBeenCalledTimes(2) // o mesmo código outra vez é permitido depois de um erro
  })

  it('enquanto procura, o botão fica inativo', () => {
    abrir({ aOcupar: true })
    expect(screen.getByRole('button', { name: 'A procurar…' })).toBeDisabled()
  })

  it('"Voltar" cancela', async () => {
    const { user, aoCancelar } = abrir()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(aoCancelar).toHaveBeenCalledTimes(1)
  })
})

describe('câmara', () => {
  it('não abre a câmara sozinha: só quando a pessoa toca', () => {
    const { suporte } = camaraFalsa()
    abrir({ suporte })
    expect(suporte.abrirCamara).not.toHaveBeenCalled()
    expect(screen.getByText(/só os números do código são enviados/)).toBeInTheDocument()
  })

  it('lê o código, entrega-o uma só vez e desliga a câmara', async () => {
    const { suporte, parar } = camaraFalsa([[], ['abc'], ['5601009969135', '5601009969135']])
    const { user, aoLer } = abrir({ suporte })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    expect(screen.getByLabelText('Imagem da câmara')).toBeInTheDocument()
    expect(screen.getByText(/Aponta a câmara ao código de barras/)).toBeInTheDocument()

    await passar(2000)
    expect(aoLer).toHaveBeenCalledExactlyOnceWith('5601009969135') // ignorou o vazio e o inválido
    expect(parar).toHaveBeenCalled()
    expect(screen.queryByLabelText('Imagem da câmara')).not.toBeInTheDocument()
  })

  it('se a pessoa recusar a câmara, explica e deixa escrever o código', async () => {
    const { suporte } = camaraFalsa([], new DOMException('x', 'NotAllowedError'))
    const { user } = abrir({ suporte })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deste permissão para usar a câmara')
    expect(screen.getByLabelText('Ou escreve o código')).toBeInTheDocument()
  })

  it('outra falha da câmara tem a sua mensagem', async () => {
    const { suporte } = camaraFalsa([], new Error('sem câmara'))
    const { user } = abrir({ suporte })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível abrir a câmara')
  })

  it('um fotograma que falha não deita o leitor abaixo', async () => {
    const { suporte } = camaraFalsa()
    const detetar = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(['5601009969135'])
    const { user, aoLer } = abrir({ suporte: { ...suporte, detetar } })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    await passar(1500)
    expect(aoLer).toHaveBeenCalledExactlyOnceWith('5601009969135')
  })

  it('ao sair do ecrã desliga a câmara (a luz do telemóvel apaga-se)', async () => {
    const { suporte, parar } = camaraFalsa()
    const { user, unmount } = abrir({ suporte })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    await screen.findByLabelText('Imagem da câmara')
    unmount()
    expect(parar).toHaveBeenCalled()
  })

  it('se a pessoa sair enquanto a câmara ainda está a abrir, a câmara desliga-se quando chegar', async () => {
    const parar = vi.fn()
    const fluxo = { getTracks: () => [{ stop: parar }] } as unknown as MediaStream
    let entregarFluxo: (f: MediaStream) => void = () => {}
    const suporte: SuporteDeCamara = {
      abrirCamara: () => new Promise((resolve) => { entregarFluxo = resolve }),
      detetar: async () => [],
    }
    const { user, unmount } = abrir({ suporte })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    unmount()
    await act(async () => { entregarFluxo(fluxo) })
    expect(parar).toHaveBeenCalledTimes(1)
  })

  it('enquanto o produto está a ser procurado, não lê mais códigos', async () => {
    const { suporte, detetar } = camaraFalsa()
    const { user } = abrir({ suporte, aOcupar: true })
    await user.click(screen.getByRole('button', { name: 'Abrir a câmara' }))
    await passar(1500)
    expect(detetar).not.toHaveBeenCalled()
  })
})
