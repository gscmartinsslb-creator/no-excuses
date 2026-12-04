import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('visita guiada', () => {
  test('aparece na primeira vez, percorre os separadores e não volta depois de saltar', async ({ page }) => {
    await entrarComoUtilizador(page, { comVisita: true })
    await page.goto('/')

    const janela = page.getByRole('dialog', { name: 'Hoje' })
    await expect(janela).toBeVisible()
    await page.getByRole('button', { name: 'Seguinte' }).tap()
    await expect(page.getByRole('dialog', { name: 'Treino' })).toBeVisible()
    await expect(page).toHaveURL(/#\/treino$/)
    await page.getByRole('button', { name: 'Seguinte' }).tap()
    await expect(page.getByRole('dialog', { name: 'Comida' })).toBeVisible()
    await expect(page).toHaveURL(/#\/comida$/)

    await page.getByRole('button', { name: 'Saltar' }).tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/#\/$/)

    await page.reload()
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('o painel não tapa a barra de separadores e o separador do passo fica em destaque', async ({ page }) => {
    await entrarComoUtilizador(page, { comVisita: true })
    await page.goto('/')
    await page.getByRole('button', { name: 'Seguinte' }).tap()
    await page.getByRole('button', { name: 'Seguinte' }).tap()
    await page.getByRole('button', { name: 'Seguinte' }).tap()
    await expect(page.getByRole('dialog', { name: 'Bem-estar' })).toBeVisible()

    const barra = await page.locator('.tabbar').boundingBox()
    const painel = await page.getByRole('dialog').boundingBox()
    expect(painel!.y + painel!.height).toBeLessThanOrEqual(barra!.y + 1)

    const cor = (nome: string) =>
      page.getByRole('link', { name: nome }).evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(await cor('Bem-estar')).not.toBe(await cor('Comida'))
    const transborda = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(transborda).toBe(false)
  })

  test('cumpre as regras de acessibilidade em cada passo', async ({ page }) => {
    await entrarComoUtilizador(page, { comVisita: true })
    await page.goto('/')
    for (let i = 0; i < 5; i++) {
      await expect(page.getByRole('dialog')).toBeVisible()
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
      await page.getByRole('button', { name: 'Seguinte' }).tap()
    }
  })

  test('chegar ao fim e rever nas Definições', async ({ page }) => {
    await entrarComoUtilizador(page, { comVisita: true })
    await page.goto('/')
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Seguinte' }).tap()
    await expect(page.getByRole('dialog', { name: 'Conquistas' })).toBeVisible()
    await page.getByRole('button', { name: 'Começar' }).tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('link', { name: 'Definições' }).tap()
    await page.getByRole('button', { name: 'Ver a visita guiada' }).tap()
    await expect(page.getByRole('dialog', { name: 'Hoje' })).toBeVisible()
  })
})
