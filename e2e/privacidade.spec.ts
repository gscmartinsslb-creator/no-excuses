import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('privacidade e dados', () => {
  test('descarregar os dados dá um ficheiro JSON com o conteúdo da conta', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    const descarga = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descarregar os meus dados' }).tap()
    expect((await descarga).suggestedFilename()).toBe('no-excuses-os-meus-dados.json')
    expect(dados.pedidosDePrivacidade).toContain('exportar')
  })

  test('apagar dados do corpo pede confirmação', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Apagar dados do corpo' }).tap()
    expect(dados.pedidosDePrivacidade).not.toContain('corpo')
    await page.getByRole('button', { name: 'Sim, apagar dados do corpo' }).tap()
    await expect.poll(() => dados.pedidosDePrivacidade).toContain('corpo')
  })

  test('apagar a conta: só com a palavra APAGAR, e depois volta ao ecrã de entrada', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Apagar a minha conta' }).tap()
    await expect(page.getByRole('button', { name: 'Apagar a minha conta' })).toBeDisabled()
    await page.getByLabel(/escreve APAGAR/).fill('APAGAR')
    await page.getByRole('button', { name: 'Apagar a minha conta' }).tap()
    await expect.poll(() => dados.pedidosDePrivacidade).toContain('conta')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
  })

  test('a política de privacidade está acessível antes de entrar', async ({ page }) => {
    await page.goto('/')
    await page.getByText('Política de privacidade').tap()
    await expect(page.getByText('Quem trata os teus dados')).toBeVisible()
  })
})
