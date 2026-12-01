import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dataIsoLisboa } from './datas'
import { useHoje } from './useHoje'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useHoje', () => {
  it('com uma data fixa (testes), devolve sempre essa data', () => {
    const fixa = new Date('2026-12-01T12:00:00Z')
    const { result } = renderHook(() => useHoje(fixa))
    expect(result.current).toBe(fixa)
  })

  it('começa no momento atual', () => {
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'))
    const { result } = renderHook(() => useHoje())
    expect(dataIsoLisboa(result.current)).toBe('2026-12-01')
  })

  it('passa para o dia seguinte sozinho, sem recarregar', () => {
    vi.setSystemTime(new Date('2026-12-01T23:50:00Z'))
    const { result } = renderHook(() => useHoje())
    expect(dataIsoLisboa(result.current)).toBe('2026-12-01')

    act(() => {
      vi.setSystemTime(new Date('2026-12-02T00:10:00Z'))
      vi.advanceTimersByTime(60_000)
    })
    expect(dataIsoLisboa(result.current)).toBe('2026-12-02')
  })

  it('usa a meia-noite de Lisboa, não a de UTC (verão)', () => {
    vi.setSystemTime(new Date('2026-07-14T22:50:00Z')) // 23:50 em Lisboa
    const { result } = renderHook(() => useHoje())
    expect(dataIsoLisboa(result.current)).toBe('2026-07-14')

    act(() => {
      vi.setSystemTime(new Date('2026-07-14T23:10:00Z')) // 00:10 em Lisboa
      vi.advanceTimersByTime(60_000)
    })
    expect(dataIsoLisboa(result.current)).toBe('2026-07-15')
  })

  it('não re-renderiza enquanto o dia é o mesmo', () => {
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useHoje()
    })
    const antes = result.current
    const rendersAntes = renders

    act(() => {
      vi.setSystemTime(new Date('2026-12-01T09:30:00Z'))
      vi.advanceTimersByTime(5 * 60_000)
    })
    expect(result.current).toBe(antes)
    expect(renders).toBe(rendersAntes)
  })

  it('atualiza quando voltas à app depois de a deixares aberta de um dia para o outro', () => {
    vi.setSystemTime(new Date('2026-12-01T20:00:00Z'))
    const { result } = renderHook(() => useHoje())

    act(() => {
      vi.setSystemTime(new Date('2026-12-02T08:00:00Z'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(dataIsoLisboa(result.current)).toBe('2026-12-02')
  })

  it('também atualiza quando a janela volta ao primeiro plano', () => {
    vi.setSystemTime(new Date('2026-12-01T20:00:00Z'))
    const { result } = renderHook(() => useHoje())
    act(() => {
      vi.setSystemTime(new Date('2026-12-03T08:00:00Z'))
      window.dispatchEvent(new Event('focus'))
    })
    expect(dataIsoLisboa(result.current)).toBe('2026-12-03')
  })

  it('deixa de ouvir quando o ecrã é fechado', () => {
    const remover = vi.spyOn(document, 'removeEventListener')
    const { unmount } = renderHook(() => useHoje())
    unmount()
    expect(remover).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    remover.mockRestore()
  })
})
