/** Regista o service worker (só na versão publicada): é ele que deixa a app abrir sem internet. */
export function registarServiceWorker(
  ativo: boolean = import.meta.env.PROD,
  servico: ServiceWorkerContainer | undefined = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker,
): void {
  if (!ativo || !servico) return
  const registar = () => void servico.register('./sw.js').catch(() => {}) // sem service worker a app funciona na mesma
  if (document.readyState === 'complete') registar()
  else window.addEventListener('load', registar, { once: true })
}