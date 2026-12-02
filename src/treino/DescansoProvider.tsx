import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { avisarFimDoDescanso, prepararSom } from './alerta'
import { DescansoContext, type EstadoDescanso } from './contexto'
import {
  ajustarDescanso,
  guardarDescanso,
  iniciarDescanso,
  lerDescansoGuardado,
  segundosRestantes,
  type Descanso,
} from './descanso'
import { lerPreferencias } from './preferencias'

/** Se a app esteve fechada e o descanso acabou há mais do que isto, não faz sentido tocar a avisar. */
const AVISO_ATE_MS = 30_000
const MOSTRAR_FIM_MS = 6000

/**
 * O descanso entre séries: começa sozinho quando guardas uma série (se a preferência estiver ligada),
 * continua se mudares de ecrã ou recarregares, e avisa no fim com som e vibração.
 */
export function DescansoProvider({ children }: { children: ReactNode }) {
  const [descanso, setDescanso] = useState<Descanso | null>(() => lerDescansoGuardado(localStorage, Date.now()))
  const [agora, setAgora] = useState(() => Date.now())
  const [terminou, setTerminou] = useState(false)

  const atualizar = useCallback((d: Descanso | null) => {
    setDescanso(d)
    guardarDescanso(localStorage, d)
  }, [])

  // O relógio só anda enquanto há descanso.
  useEffect(() => {
    if (!descanso) return
    setAgora(Date.now())
    const id = setInterval(() => setAgora(Date.now()), 250)
    const aoVoltar = () => setAgora(Date.now())
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [descanso])

  // Chegou ao fim.
  useEffect(() => {
    if (!descanso || agora < descanso.fimEm) return
    if (agora - descanso.fimEm < AVISO_ATE_MS) {
      avisarFimDoDescanso(lerPreferencias())
      setTerminou(true)
    }
    atualizar(null)
  }, [agora, descanso, atualizar])

  useEffect(() => {
    if (!terminou) return
    const id = setTimeout(() => setTerminou(false), MOSTRAR_FIM_MS)
    return () => clearTimeout(id)
  }, [terminou])

  // O som só toca depois de a pessoa tocar no ecrã (regra do Android): prepara-se no primeiro toque.
  useEffect(() => {
    document.addEventListener('pointerdown', prepararSom, { once: true })
    return () => document.removeEventListener('pointerdown', prepararSom)
  }, [])

  const iniciar = useCallback(
    (segundos: number) => {
      const agoraMs = Date.now()
      const novo = iniciarDescanso(segundos, agoraMs)
      setTerminou(false)
      setAgora(agoraMs)
      atualizar(novo)
    },
    [atualizar],
  )

  const ajustar = useCallback(
    (deltaSeg: number) => {
      if (!descanso) return
      const agoraMs = Date.now()
      setAgora(agoraMs)
      atualizar(ajustarDescanso(descanso, deltaSeg, agoraMs))
    },
    [descanso, atualizar],
  )

  const saltar = useCallback(() => {
    setTerminou(false)
    atualizar(null)
  }, [atualizar])

  const valor = useMemo<EstadoDescanso>(
    () => ({
      descanso,
      restante: descanso ? segundosRestantes(descanso, agora) : 0,
      terminou,
      iniciar,
      ajustar,
      saltar,
    }),
    [descanso, agora, terminou, iniciar, ajustar, saltar],
  )

  return <DescansoContext.Provider value={valor}>{children}</DescansoContext.Provider>
}
