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
    // Volta a Hoje, dentro da mesma app (sem recarregar a conta).
    await expect(page).toHaveURL(/#\/$/)
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirmar e começar' })).toHaveCount(0)
  })

  test('a meio do treino: o descanso continua a contar e a avisar, e o gesto de voltar cancela', async ({ page }) => {
    await page.clock.install()
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await page.getByLabel('Carga em kg, série 1').fill('60')
    await page.getByLabel('Repetições, série 1').fill('8')
    await page.getByLabel('Repetições, série 1').blur()
    await expect(page.getByRole('timer')).toBeVisible()

    await page.getByRole('link', { name: 'Definições' }).tap()
    await page.getByRole('button', { name: 'Mudar o meu plano' }).tap()
    await page.getByRole('button', { name: 'Continuar' }).tap()
    await expect(page.getByRole('radio', { name: /Ganhar músculo/ })).toBeChecked()
    // O questionário abre dentro da app: o descanso e os separadores continuam lá.
    await expect(page.getByRole('timer')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()

    // O gesto de voltar do Android (= voltar do browser) sai sem mudar nada.
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'Definições' })).toBeVisible()
    await expect(page.getByRole('timer')).toBeVisible()
    expect(dados.guardados).toHaveLength(0)

    // Se o descanso acabar com o questionário aberto, avisa na mesma.
    await page.getByRole('button', { name: 'Mudar o meu plano' }).tap()
    await page.getByRole('button', { name: 'Continuar' }).tap()
    await expect(page.getByRole('radio', { name: /Ganhar músculo/ })).toBeChecked()
    await page.clock.fastForward(95_000)
    await expect(page.getByText(/Descanso terminado/)).toBeVisible()
  })
})
