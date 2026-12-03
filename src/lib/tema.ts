/** O aspeto da app: automático (segue o telemóvel), claro ou escuro. A escolha fica só neste telemóvel. */
export type EscolhaDeTema = 'auto' | 'claro' | 'escuro'
export type TemaAplicado = 'claro' | 'escuro'

export const CHAVE_TEMA = 'no-excuses:tema'

const COR_DA_BARRA: Record<TemaAplicado, string> = { claro: '#ffffff', escuro: '#0e1522' }

export function lerEscolhaDeTema(): EscolhaDeTema {
  try {
    const guardado = window.localStorage.getItem(CHAVE_TEMA)
    return guardado === 'claro' || guardado === 'escuro' ? guardado : 'auto'
  } catch {
    return 'auto'
  }
}

function telemovelPedeEscuro(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true
}

export function temaEfetivo(escolha: EscolhaDeTema): TemaAplicado {
  if (escolha === 'auto') return telemovelPedeEscuro() ? 'escuro' : 'claro'
  return escolha
}

/** Põe o atributo no <html> (os tokens de cor em index.css reagem a ele) e a cor da barra do telemóvel. */
export function aplicarTema(escolha: EscolhaDeTema): TemaAplicado {
  const tema = temaEfetivo(escolha)
  document.documentElement.dataset.tema = tema
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_DA_BARRA[tema])
  return tema
}

/** Guarda a escolha e aplica-a logo. Se o armazenamento falhar, o tema muda na mesma (só não fica guardado). */
export function mudarTema(escolha: EscolhaDeTema): TemaAplicado {
  try {
    if (escolha === 'auto') window.localStorage.removeItem(CHAVE_TEMA)
    else window.localStorage.setItem(CHAVE_TEMA, escolha)
  } catch {
    // sem armazenamento: aplica-se na mesma
  }
  return aplicarTema(escolha)
}

/** Chamado no arranque: aplica o tema e, em «Automático», acompanha o telemóvel se ele mudar (ex.: modo noite). */
export function iniciarTema(): void {
  aplicarTema(lerEscolhaDeTema())
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (lerEscolhaDeTema() === 'auto') aplicarTema('auto')
  })
}
