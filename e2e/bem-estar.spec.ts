import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('bem-estar', () => {
  test('a aba existe, pede consentimento e depois deixa registar o sono', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Bem-estar' }).tap()

    await expect(page.getByRole('heading', { level: 1, name: 'Bem-estar' })).toBeVisible()
    await expect(page.getByText('Teste grátis: faltam 7 dias.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardar sono' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Aceito guardar estes dados' }).tap()
    await expect(page.getByRole('button', { name: 'Guardar sono' })).toBeVisible()
    expect(dados.bemEstar.consentimento).toBe(true)

    await page.getByRole('radio', { name: /^4 de 5/ }).check()
    await page.getByRole('button', { name: 'Guardar sono' }).tap()
    await expect(page.getByText('Sono guardado.')).toBeVisible()
    await expect.poll(() => dados.bemEstar.sono.length).toBe(1)
    await expect(page.getByRole('list', { name: 'Registos de sono' })).toContainText('8 h')
  })

  test('os registos continuam lá depois de recarregar e podem apagar-se', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { bemEstarConsentimento: true })
    await page.goto('/#/bem-estar')
    await page.getByRole('radio', { name: /^5 de 5/ }).check()
    await page.getByRole('button', { name: 'Guardar sono' }).tap()
    await expect(page.getByRole('list', { name: 'Registos de sono' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('list', { name: 'Registos de sono' })).toBeVisible()
    await page.getByRole('button', { name: /Apagar o sono de/ }).tap()
    await expect(page.getByRole('list', { name: 'Registos de sono' })).toHaveCount(0)
    expect(dados.bemEstar.sono).toHaveLength(0)
  })

  test('peso e diário guardam-se', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { bemEstarConsentimento: true })
    await page.goto('/#/bem-estar')
    await page.getByRole('button', { name: 'Corpo' }).tap()
    await page.getByLabel('Peso (kg)').fill('78,4')
    await page.getByRole('button', { name: 'Guardar' }).tap()
    await expect(page.getByText('Peso guardado.')).toBeVisible()
    await expect.poll(() => dados.bemEstar.corpo.length).toBe(1)

    await page.getByRole('button', { name: 'Diário' }).tap()
    await page.getByRole('group', { name: 'Energia' }).getByRole('radio', { name: /^4 de 5/ }).check()
    await page.getByRole('group', { name: 'Humor' }).getByRole('radio', { name: /^3 de 5/ }).check()
    await page.getByRole('button', { name: 'Guardar' }).tap()
    await expect(page.getByText('Diário guardado.')).toBeVisible()
    await expect.poll(() => dados.bemEstar.diario.length).toBe(1)
  })

  test('a aba Padrões mostra a explicação quando ainda não há dados', async ({ page }) => {
    await entrarComoUtilizador(page, { bemEstarConsentimento: true })
    await page.goto('/#/bem-estar')
    await page.getByRole('button', { name: 'Padrões' }).tap()
    await expect(page.getByText(/Ainda não há dados para comparar/)).toBeVisible()
    const transborda = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(transborda).toBe(false)
  })

  test('retirar o consentimento nas definições de privacidade apaga tudo', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { bemEstarConsentimento: true })
    await page.goto('/#/bem-estar')
    await page.getByRole('radio', { name: /^4 de 5/ }).check()
    await page.getByRole('button', { name: 'Guardar sono' }).tap()
    await expect.poll(() => dados.bemEstar.sono.length).toBe(1)

    await page.goto('/#/definicoes')
    await page.getByRole('button', { name: 'Retirar consentimento do bem-estar' }).tap()
    await page.getByRole('button', { name: 'Sim, retirar e apagar' }).tap()
    await expect.poll(() => dados.bemEstar.consentimento).toBe(false)
    expect(dados.bemEstar.sono).toHaveLength(0)
  })

  test('a barra de separadores com 6 abas cabe no telemóvel sem cortar texto', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/')
    const separadores = page.locator('.tabbar .tab')
    await expect(separadores).toHaveCount(6)
    const cortado = await separadores.evaluateAll((els) => els.some((e) => e.scrollWidth > e.clientWidth))
    expect(cortado).toBe(false)
  })
})
