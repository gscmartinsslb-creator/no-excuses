import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

// Aqui o service worker TEM de estar ativo (nos outros testes está bloqueado).
test.use({ serviceWorkers: 'allow' })

test.describe('instalar a app (PWA)', () => {
  test('o manifesto está ligado e descreve uma app instalável', async ({ page, request }) => {
    await entrarComoUtilizador(page)
    await page.goto('/')
    const ligacao = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(ligacao).toBe('./manifest.webmanifest')

    const manifesto = await (await request.get('/manifest.webmanifest')).json()
    expect(manifesto).toMatchObject({ name: 'No Excuses', display: 'standalone', start_url: './', lang: 'pt-PT' })
    const tamanhos = manifesto.icons.map((i: { sizes: string }) => i.sizes)
    expect(tamanhos).toContain('192x192')
    expect(tamanhos).toContain('512x512')
    expect(manifesto.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
    for (const icone of manifesto.icons as Array<{ src: string }>) {
      const r = await request.get(`/${icone.src}`)
      expect(r.status(), icone.src).toBe(200)
      expect(r.headers()['content-type']).toContain('image/png')
    }
  })

  test('o service worker fica ativo e a publicação tem uma versão própria', async ({ page, request }) => {
    await entrarComoUtilizador(page)
    await page.goto('/')
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15000 })
    const texto = await (await request.get('/sw.js')).text()
    expect(texto).not.toContain("'__VERSAO__'")
    expect(texto).toMatch(/const VERSAO = '[a-z0-9]+'/)
  })
})

test.describe('sem internet', () => {
  test('a app abre sem rede e mostra o último treino e o aviso; registar falha com mensagem clara', async ({ page, context }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByRole('heading', { level: 1, name: /Treino/ })).toBeVisible()
    await expect(page.getByText('Supino plano com barra').or(page.getByText('Remada com barra')).first()).toBeVisible()
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15000 })
    // Dar tempo à instalação do service worker guardar a página e os ficheiros.
    await page.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0]!)).keys()).length >= 3)
    // Corta a internet: o site (localhost) e o Supabase deixam de responder.
    await context.setOffline(true)
    await page.route('**/rest/v1/**', (rota) => rota.abort('internetdisconnected'))
    await page.route('**/auth/v1/**', (rota) => rota.abort('internetdisconnected'))
    await page.reload()

    await expect(page.getByRole('status').filter({ hasText: 'Sem ligação' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: /Treino/ })).toBeVisible()
    await expect(page.getByText('Supino plano com barra').or(page.getByText('Remada com barra')).first()).toBeVisible()

    // Registar exige internet: o erro é claro e o treino não fica "meio marcado".
    await page.getByRole('link', { name: 'Hoje' }).tap()
    await page.getByRole('button', { name: 'Fui ao ginásio' }).tap()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()  })
})