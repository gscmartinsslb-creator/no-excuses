import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('enviar sugestão ou erro', () => {
  test('escrever nas Definições, enviar e ver a confirmação; à 6.ª no mesmo dia aparece o limite', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/definicoes')
    await page.getByRole('radio', { name: 'Algo não funciona' }).check()
    await page.getByLabel('A tua mensagem').fill('O botão de guardar não responde no meu telemóvel.')
    await page.getByRole('button', { name: 'Enviar' }).tap()
    await expect(page.getByText('Obrigado! A tua mensagem foi enviada.')).toBeVisible()
    expect(dados.sugestoes).toHaveLength(1)
    expect(dados.sugestoes[0]).toMatchObject({ tipo: 'problema', texto: 'O botão de guardar não responde no meu telemóvel.' })
    expect((dados.sugestoes[0]!.contexto as Record<string, unknown>).largura).toBeGreaterThan(0)
    await expect(page.getByLabel('A tua mensagem')).toHaveValue('')

    for (let i = 2; i <= 5; i++) {
      await page.getByLabel('A tua mensagem').fill(`Sugestão número ${i} para a app.`)
      await page.getByRole('button', { name: 'Enviar' }).tap()
      await expect.poll(() => dados.sugestoes.length).toBe(i)
      // Esperar que o envio acabe (a caixa fica vazia): senão o texto seguinte é escrito e logo apagado pela resposta.
      await expect(page.getByLabel('A tua mensagem')).toHaveValue('')
      await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled()
    }
    await page.getByLabel('A tua mensagem').fill('Mais uma sugestão para hoje.')
    await page.getByRole('button', { name: 'Enviar' }).tap()
    await expect(page.getByRole('alert')).toHaveText('Já enviaste 5 mensagens nas últimas 24 horas. Tenta mais tarde.')
    await expect(page.getByLabel('A tua mensagem')).toHaveValue('Mais uma sugestão para hoje.')
  })
})
