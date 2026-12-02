import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

/* O boneco do Treino: anima, pára, roda, e quem pediu menos movimento vê-o parado. */

const desenho = (page: import('@playwright/test').Page) =>
  page.locator('.boneco-tela svg').first().evaluate((svg) => svg.innerHTML)

test.describe('boneco do exercício', () => {
  test('anima sozinho, pára quando se pede e muda de vista', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByRole('img', { name: /Ilustração animada do exercício/ })).toBeVisible()

    const inicio = await desenho(page)
    await expect.poll(() => desenho(page), { timeout: 5000 }).not.toBe(inicio)

    await page.getByRole('button', { name: 'Parar', exact: true }).tap()
    const parado = await desenho(page)
    await page.waitForTimeout(700)
    expect(await desenho(page)).toBe(parado)

    await page.getByRole('button', { name: 'De frente', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'De frente', exact: true })).toHaveAttribute('aria-pressed', 'true')
    expect(await desenho(page)).not.toBe(parado)
  })

  test('arrastar com o dedo roda o boneco', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await page.getByRole('button', { name: 'Parar', exact: true }).tap()
    const caixa = await page.locator('.boneco-tela').first().boundingBox()
    const antes = await desenho(page)
    await page.mouse.move(caixa!.x + 60, caixa!.y + 80)
    await page.mouse.down()
    await page.mouse.move(caixa!.x + 160, caixa!.y + 80, { steps: 6 })
    await page.mouse.up()
    expect(await desenho(page)).not.toBe(antes)
  })

  test('quem pediu menos movimento vê o boneco parado', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByRole('button', { name: 'Reproduzir', exact: true })).toBeVisible()
    const parado = await desenho(page)
    await page.waitForTimeout(800)
    expect(await desenho(page)).toBe(parado)
  })

  test('não tem problemas de acessibilidade nem é bloqueado pela política de segurança', async ({ page }) => {
    const bloqueios: string[] = []
    page.on('console', (m) => {
      if (/content security policy/i.test(m.text())) bloqueios.push(m.text())
    })
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByRole('img', { name: /Ilustração animada do exercício/ })).toBeVisible()
    const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(resultado.violations).toEqual([])
    expect(bloqueios).toEqual([])
  })
})
