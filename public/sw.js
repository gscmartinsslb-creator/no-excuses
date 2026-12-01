/*
 * Service worker: deixa a app abrir sem internet. Só trata pedidos do próprio site (GET); tudo o resto
 * (Supabase, Open Food Facts, YouTube) vai direto à rede, como antes. Os DADOS offline são tratados
 * dentro da app (src/dados/comCache.ts), não aqui.
 * O texto __VERSAO__ é trocado por um número único em cada build (ver vite.config.ts): assim, cada
 * publicação instala um service worker novo e apaga a cache antiga.
 */
const VERSAO = '__VERSAO__'
const CACHE = `no-excuses-${VERSAO}`
const ESCOPO = self.registration.scope

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // A página inicial diz que ficheiros (com nomes únicos) esta versão usa: guardamo-los todos.
      const resposta = await fetch(new URL('index.html', ESCOPO), { cache: 'reload' })
      const html = await resposta.clone().text()
      const ficheiros = [...html.matchAll(/(?:src|href)="([^"#?]+)"/g)]
        .map((m) => new URL(m[1], ESCOPO).href)
        .filter((url) => url.startsWith(ESCOPO))
      await cache.put(new URL('index.html', ESCOPO), resposta)
      const guardar = async (url) => {
        try {
          await cache.add(url)
        } catch {
          // Um ficheiro que falhe não impede a instalação: guarda-se quando for pedido.
        }
      }
      await Promise.all([...new Set(ficheiros)].map(guardar))
      // Os ficheiros de CSS pedem tipos de letra: guardamo-los também (senão, sem rede, ficava a letra do sistema).
      for (const css of ficheiros.filter((f) => f.endsWith('.css'))) {
        const texto = await (await cache.match(css))?.text()
        const letras = [...(texto ?? '').matchAll(/url\(([^)]+)\)/g)]
          .map((m) => m[1].replace(/['"]/g, '').trim())
          .filter((u) => !u.startsWith('data:'))
          .map((u) => new URL(u, css).href)
          .filter((u) => u.startsWith(ESCOPO))
        await Promise.all([...new Set(letras)].map(guardar))
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      const nomes = await caches.keys()
      await Promise.all(nomes.filter((n) => n.startsWith('no-excuses-') && n !== CACHE).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET') return
  const url = new URL(pedido.url)
  if (!url.href.startsWith(ESCOPO)) return // outros sites: não mexemos

  // Abrir a app: tenta a rede (para apanhar versões novas) e, sem rede, usa a página guardada.
  if (pedido.mode === 'navigate') {
    evento.respondWith(
      (async () => {
        try {
          const resposta = await fetch(pedido)
          if (resposta.ok) {
            const copia = resposta.clone()
            const cache = await caches.open(CACHE)
            await cache.put(new URL('index.html', ESCOPO), copia)
          }
          return resposta
        } catch {
          const guardada = await caches.match(new URL('index.html', ESCOPO), { ignoreVary: true })
          return guardada ?? Response.error()
        }
      })(),
    )
    return
  }

  // Ficheiros da app (nomes únicos por versão, ícones, manifesto): primeiro a cache, senão a rede.
  evento.respondWith(
    (async () => {
      // ignoreVary: alguns servidores respondem com 'Vary: Origin' e o pedido da cache (sem Origin) deixava de coincidir.
      const guardado = await caches.match(pedido, { ignoreVary: true })
      if (guardado) return guardado
      const resposta = await fetch(pedido)
      if (resposta.ok && resposta.type === 'basic') {
        const copia = resposta.clone()
        const cache = await caches.open(CACHE)
        await cache.put(pedido, copia)
      }
      return resposta
    })(),
  )
})

// Notificações (lembretes): o servidor envia {title, body}; ao tocar, abre (ou volta a) a app.
// O endereço a abrir é sempre o da própria app: nunca o que vem na mensagem.
self.addEventListener('push', (evento) => {
  let dados = {}
  try {
    dados = evento.data ? evento.data.json() : {}
  } catch {
    dados = {}
  }
  const titulo = typeof dados.title === 'string' && dados.title.trim() ? dados.title.slice(0, 80) : 'No Excuses'
  const corpo = typeof dados.body === 'string' ? dados.body.slice(0, 200) : ''
  const icone = new URL('icons/icon-192.png', ESCOPO).href
  evento.waitUntil(self.registration.showNotification(titulo, { body: corpo, icon: icone, badge: icone, tag: 'no-excuses-lembrete' }))
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const janela of janelas) {
        if (janela.url.startsWith(ESCOPO) && 'focus' in janela) return janela.focus()
      }
      return self.clients.openWindow(ESCOPO)
    })(),
  )
})
