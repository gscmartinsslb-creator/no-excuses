import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { simularServidorAuth } from './ajudas'

// Aqui a página de apresentação ainda não foi vista (nos outros testes o config marca-a como vista).
test.use({ storageState: { cookies: [], origins: [] } })

async function violacoes(page: Page) {
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

function vigiarBloqueios(page: Page) {
  const bloqueios: string[] = []
  page.on('console', (m) => {
    if (/content security policy/i.test(m.text())) bloqueios.push(m.text())
  })
  return bloqueios
}

test.describe('página de apresentação', () => {
  test('aparece à 1.ª vez, sem erros de acessibilidade nem da CSP, e sem scroll lateral', async ({ page }) => {
    const bloqueios = vigiarBloqueios(page)
    await simularServidorAuth(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: /Sem desculpas/ })).toBeVisible()
    await expect(page.getByRole('img', { name: /Ilustração animada/ })).toBeVisible()
    expect(await violacoes(page)).toEqual([])
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra).toBeLessThanOrEqual(0)
    expect(bloqueios).toEqual([])
  })

  test('«Começar» abre a criação de conta e à 2.ª visita vai direto à entrada', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Começar' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Cria a tua conta' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
  })

  test('«Já tenho conta» leva à entrada', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Já tenho conta' }).first().tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
  })

  test('treinadores: o botão abre um email para o endereço da app', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'És treinador?' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Quero testar' })).toHaveAttribute(
      'href',
      /^mailto:noexcuses\.training\.app@gmail\.com\?/,
    )
  })
})

test.describe('página de apresentação em escuro', () => {
  test.use({ colorScheme: 'dark' })

  test('sem erros de acessibilidade (contraste)', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: /Sem desculpas/ })).toBeVisible()
    expect(await violacoes(page)).toEqual([])
  })
})
