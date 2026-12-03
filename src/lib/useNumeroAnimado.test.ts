import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefereMenosMovimento } from './movimento'
import { useNumeroAnimado } from './useNumeroAnimado'

afterEach(() => {
  vi.mocked(prefereMenosMovimento).mockReturnValue(true)
  vi.restoreAllMocks()
})

describe('useNumeroAnimado', () => {
  it('mostra logo o valor certo ao abrir', () => {
    const { result } = renderHook(() => useNumeroAnimado(120))
    expect(result.current).toBe(120)
  })

  it('com menos movimento, muda de uma vez', () => {
    const { result, rerender } = renderHook(({ n }) => useNumeroAnimado(n), { initialProps: { n: 10 } })
    rerender({ n: 60 })
    expect(result.current).toBe(60)
  })

  it('com movimento, sobe passo a passo e acaba no valor certo', () => {
    vi.mocked(prefereMenosMovimento).mockReturnValue(false)
    let agora = 0
    const pedidos: FrameRequestCallback[] = []
    vi.spyOn(performance, 'now').mockImplementation(() => agora)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => pedidos.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => undefined)

    const { result, rerender } = renderHook(({ n }) => useNumeroAnimado(n, 600), { initialProps: { n: 0 } })
    rerender({ n: 100 })

    agora = 300
    act(() => pedidos.shift()?.(agora))
    expect(result.current).toBeGreaterThan(0)
    expect(result.current).toBeLessThan(100)

    agora = 700
    act(() => pedidos.shift()?.(agora))
    expect(result.current).toBe(100)
    vi.unstubAllGlobals()
  })
})
