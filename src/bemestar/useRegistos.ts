import { useCallback, useEffect, useState } from 'react'
import type { Resultado } from '../dados/tipos'

export type EstadoRegistos<T> =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; registos: T[] }

/** Carrega uma lista de registos e deixa recarregar (depois de guardar ou apagar). */
export function useRegistos<T>(carregar: () => Promise<Resultado<T[]>>) {
  const [estado, setEstado] = useState<EstadoRegistos<T>>({ tipo: 'a-carregar' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let cancelado = false
    void carregar().then((r) => {
      if (cancelado) return
      setEstado(r.ok ? { tipo: 'pronto', registos: r.valor } : { tipo: 'erro', erro: r.erro })
    })
    return () => {
      cancelado = true
    }
  }, [carregar, tentativa])

  const recarregar = useCallback(() => setTentativa((n) => n + 1), [])
  return { estado, recarregar }
}
