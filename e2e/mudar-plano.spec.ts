import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('mudar o meu plano', () => {
  test('nas Definições: confirmar, ver as respostas atuais, cancelar e depois gerar um plano novo', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/definicoes')
    await page.getByRole('button', { name: 'Mudar o meu plano' }).tap()
    await expect(page.getByText(/ficam no plano antigo/)).toBeVisible()
    await page.getByRole('button', { name: 'Continuar' }).tap()

    // Começa com as respostas guardadas.
    await expect(page.getByRole('radio', { name: /Ganhar músculo/ })).toBeChecked()
    await page.getByRole('button', { name: 'Cancelar' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Definições' })).toBeVisible()
    expect(dados.guardados).toHaveLength(0)

    // Agora a sério: passa os passos com as mesmas respostas e confirma.
    await page.getByRole('button', { name: 'Mudar o meu plano' }).tap()
    await page.getByRole('button', { name: 'Continuar' }).tap()
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Continuar' }).tap()
    await page.getByRole('button', { name: 'Confirmar e começar' }).tap()
    await expect.poll(() => dados.guardados.length).toBe(1)
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
  })
})
