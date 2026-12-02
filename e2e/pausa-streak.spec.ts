import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

/* Semana de pausa do streak (Fase 4). */

test.describe('semana de pausa', () => {
  test('pausar a semana congela o streak no cabeçalho e dá para cancelar', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Pausar esta semana' }).tap()
    await page.getByRole('button', { name: 'Pausar esta semana' }).tap()
    await expect(page.getByText('Esta semana está em pausa')).toBeVisible()
    await expect(page.locator('.topbar')).toContainText('⏸')

    await page.goto('/#/')
    await expect(page.getByText(/Semana de pausa: o streak está congelado/)).toBeVisible()

    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Cancelar a pausa desta semana' }).tap()
    await expect(page.getByRole('button', { name: 'Pausar esta semana' })).toBeVisible()
    await expect(page.locator('.topbar')).toContainText('🔥')
  })
})
