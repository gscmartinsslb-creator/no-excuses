import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

/* Treino em curso: temporizador de descanso, resumo ao terminar, calculadora de discos e preferências. */

async function guardarSerie(page: Page, n: number, kg: string, reps: string) {
  await page.getByLabel(`Carga em kg, série ${n}`).fill(kg)
  await page.getByLabel(`Repetições, série ${n}`).fill(reps)
  await page.getByLabel(`Repetições, série ${n}`).blur()
  await expect(page.getByText(`Série ${n} guardada`)).toBeAttached()
}

test.describe('temporizador de descanso', () => {
  test('começa ao guardar uma série, acompanha-te noutros ecrãs e não tapa os separadores', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await guardarSerie(page, 1, '60', '8')

    const relogio = page.getByRole('timer')
    await expect(relogio).toBeVisible()
    await expect(relogio).toHaveText(/1:(30|29|28)/)

    const barra = await page.getByRole('region', { name: 'Descanso entre séries' }).boundingBox()
    const separadores = await page.locator('.tabbar').boundingBox()
    expect(barra!.y + barra!.height).toBeLessThanOrEqual(separadores!.y + 1)

    await page.getByRole('link', { name: 'Hoje', exact: true }).tap()
    await expect(page.getByRole('timer')).toBeVisible()
    await page.getByRole('button', { name: 'Saltar' }).tap()
    await expect(page.getByRole('timer')).toHaveCount(0)
  })

  test('+15 s e −15 s mudam o tempo', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await guardarSerie(page, 1, '60', '8')
    await page.getByRole('button', { name: 'Mais 15 segundos' }).tap()
    await expect(page.getByRole('timer')).toHaveText(/1:(45|44|43)/)
    await page.getByRole('button', { name: 'Menos 15 segundos' }).tap()
    await page.getByRole('button', { name: 'Menos 15 segundos' }).tap()
    await expect(page.getByRole('timer')).toHaveText(/1:(15|14|13)/)
  })

  test('no fim mostra o aviso e vibra', async ({ page }) => {
    await page.clock.install()
    await page.addInitScript(() => {
      ;(window as unknown as { __vibracoes: number }).__vibracoes = 0
      navigator.vibrate = () => {
        ;(window as unknown as { __vibracoes: number }).__vibracoes += 1
        return true
      }
    })
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await guardarSerie(page, 1, '60', '8')
    await expect(page.getByRole('timer')).toBeVisible()

    await page.clock.fastForward(95_000)
    await expect(page.getByText(/Descanso terminado/)).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { __vibracoes: number }).__vibracoes)).toBe(1)
  })

  test('cumpre as regras de acessibilidade com a barra do descanso aberta', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await guardarSerie(page, 1, '60', '8')
    await expect(page.getByRole('timer')).toBeVisible()
    const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(resultado.violations).toEqual([])
  })
})

test.describe('terminar o treino', () => {
  test('mostra o resumo com séries, volume e XP', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await guardarSerie(page, 1, '60', '8')
    await guardarSerie(page, 2, '62,5', '6')
    await page.getByRole('button', { name: 'Terminar treino' }).tap()

    const resumo = page.getByRole('region', { name: 'Treino terminado' })
    await expect(resumo).toBeVisible()
    await expect(resumo).toContainText('855 kg')
    await expect(resumo).toContainText('+55 XP')
    await expect(page.getByRole('timer')).toHaveCount(0)

    const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(resultado.violations).toEqual([])

    await page.getByRole('button', { name: 'Fechar' }).tap()
    await expect(resumo).toHaveCount(0)
  })
})

test.describe('calculadora de discos', () => {
  test('diz os discos de cada lado', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await page.getByText('Calculadora de discos').tap()
    await page.getByLabel('Carga total (kg)').fill('100')
    await expect(page.getByText('Em cada lado: 25 + 15 kg.')).toBeVisible()
  })
})

test.describe('preferências do treino', () => {
  test('desligar o descanso automático nas Definições faz com que guardar não o comece', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/definicoes')
    const caixa = page.getByRole('checkbox', { name: /Começar o descanso sozinho/ })
    await expect(caixa).toBeChecked()
    await caixa.uncheck()

    await page.getByRole('link', { name: 'Treino', exact: true }).tap()
    await guardarSerie(page, 1, '60', '8')
    await expect(page.getByRole('timer')).toHaveCount(0)
  })
})
