import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.beforeEach(async ({ page }) => {
  await entrarComoUtilizador(page)
})

/** Regista erros de JavaScript e mensagens de erro da consola durante o teste. */
function vigiarErros(page: Page) {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(`console: ${m.text()}`)
  })
  return erros
}

test('abre sem erros e mostra o ecrã Hoje', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/')
  await expect(page.getByText('No Excuses').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
  expect(erros).toEqual([])
})

test('percorre as 4 abas com toques', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })

  await nav.getByRole('link', { name: 'Treino' }).tap()
  await expect(page).toHaveURL(/#\/treino$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/treino/i)

  await nav.getByRole('link', { name: 'Motivação' }).tap()
  await expect(page).toHaveURL(/#\/motivacao$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Motivação' })).toBeVisible()

  await nav.getByRole('link', { name: 'Conquistas' }).tap()
  await expect(page).toHaveURL(/#\/conquistas$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Conquistas' })).toBeVisible()

  await page.getByRole('link', { name: 'Definições' }).tap()
  await expect(page).toHaveURL(/#\/definicoes$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Definições' })).toBeVisible()

  await nav.getByRole('link', { name: 'Hoje' }).tap()
  await expect(page).toHaveURL(/#\/$/)
  expect(erros).toEqual([])
})

test('o botão regista o treino e o streak sobe', async ({ page }) => {
  await page.goto('/')
  const cabecalho = page.getByRole('banner')
  await expect(cabecalho).toContainText('0 treinos seguidos')

  await page.getByRole('button', { name: 'Fui ao ginásio' }).tap()

  await expect(page.getByText('Treino registado')).toBeVisible()
  await expect(cabecalho).toContainText('1 treino seguido')
  await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toHaveCount(0)
})

test('não há scroll horizontal em nenhum ecrã', async ({ page }) => {
  for (const rota of ['/', '/treino', '/motivacao', '/conquistas']) {
    await page.goto(`/#${rota}`)
    const transborda = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(transborda, `scroll horizontal em ${rota}`).toBe(false)
  }
})

test('a barra de navegação fica sempre visível ao fundo', async ({ page }) => {
  await page.goto('/#/treino')
  await page.mouse.wheel(0, 2000)
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(nav).toBeInViewport()
})

test('os alvos de toque têm pelo menos 44 px', async ({ page }) => {
  await page.goto('/')
  const alvos = [
    page.getByRole('button', { name: 'Fui ao ginásio' }),
    ...(await page.getByRole('link').all()),
  ]
  for (const alvo of alvos) {
    const caixa = await alvo.boundingBox()
    expect(caixa, 'elemento sem caixa').not.toBeNull()
    expect(caixa!.height).toBeGreaterThanOrEqual(44)
  }
})
