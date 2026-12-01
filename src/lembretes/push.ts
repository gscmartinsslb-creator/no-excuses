import type { SubscricaoPush } from './tipos'

/** Tudo o que o ecrã de lembretes precisa do browser (os testes trocam isto por uma versão falsa). */
export type PushApi = {
  suportado: () => boolean
  permissao: () => NotificationPermission
  pedirPermissao: () => Promise<NotificationPermission>
  /** A subscrição deste telemóvel, se existir. */
  subscricaoAtual: () => Promise<SubscricaoPush | null>
  subscrever: (chavePublica: string) => Promise<SubscricaoPush>
  /** Cancela a subscrição deste telemóvel. Devolve o endereço cancelado (para a base de dados esquecer) ou null. */
  cancelar: () => Promise<string | null>
}

/** A chave pública vem em base64url: o browser quer bytes. */
export function chaveEmBytes(chave: string): Uint8Array<ArrayBuffer> {
  const base64 = chave.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(chave.length / 4) * 4, '=')
  const texto = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(texto.length))
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i)
  return bytes
}

function emSubscricao(sub: PushSubscription): SubscricaoPush {
  const json = sub.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!json.endpoint || !p256dh || !auth) throw new Error('Subscrição de notificações incompleta')
  return { endpoint: json.endpoint, p256dh, auth }
}

/**
 * O registo do service worker, se existir. Atenção: `navigator.serviceWorker.ready` nunca responde quando não há
 * service worker (desenvolvimento, modo privado, registo falhado): por isso só se espera por ele se houver registo.
 */
async function registoAtivo(): Promise<ServiceWorkerRegistration | null> {
  const registo = await navigator.serviceWorker.getRegistration()
  return registo ? navigator.serviceWorker.ready : null
}

export const pushDoBrowser: PushApi = {
  suportado: () =>
    typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  permissao: () => Notification.permission,
  pedirPermissao: () => Notification.requestPermission(),
  subscricaoAtual: async () => {
    const registo = await registoAtivo()
    const sub = registo ? await registo.pushManager.getSubscription() : null
    return sub ? emSubscricao(sub) : null
  },
  subscrever: async (chavePublica) => {
    const registo = await registoAtivo()
    if (!registo) throw new Error('Service worker indisponível')
    const sub = await registo.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chavePublica) })
    return emSubscricao(sub)
  },
  cancelar: async () => {
    const registo = await registoAtivo()
    const sub = registo ? await registo.pushManager.getSubscription() : null
    if (!sub) return null
    const endpoint = sub.endpoint
    await sub.unsubscribe()
    return endpoint
  },
}