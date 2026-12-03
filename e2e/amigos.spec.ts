import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

test.describe('amigos e desafios', () => {
  test('sem consentimento explica o que se partilha; ao aceitar aparece o código', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/motivacao')
    await expect(page.getByText('Nunca veem pesos, comida, sono, medidas nem notas.')).toBeVisible()
    await expect(page.getByText('ABCD2345')).toHaveCount(0)
    await page.getByRole('button', { name: 'Aceito partilhar com amigos' }).tap()
    await expect(page.getByText('ABCD2345')).toBeVisible()
  })

  test('pede amizade com um código e mostra erro com um código errado', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { socialConsentimento: true })
    await page.goto('/#/motivacao')
    await page.getByLabel('Código de um amigo').fill('ZZZZZZZZ')
    await page.getByRole('button', { name: 'Pedir amizade' }).tap()
    await expect(page.getByRole('alert').filter({ hasText: 'Não encontrámos esse código' })).toBeVisible()

    await page.getByLabel('Código de um amigo').fill('qwer2345')
    await page.getByRole('button', { name: 'Pedir amizade' }).tap()
    await expect(page.getByText('Pedido enviado.')).toBeVisible()
    await expect(page.getByText('Diogo')).toBeVisible()
    expect(dados.social.pedidos).toEqual(['ZZZZZZZZ', 'qwer2345'])
  })

  test('aceita um pedido, cria um desafio e a página passa no axe (claro e escuro)', async ({ page }) => {
    await entrarComoUtilizador(page, {
      socialConsentimento: true,
      pedidosRecebidos: [{ id: 'p1', name: 'Carla' }],
    })
    await page.goto('/#/motivacao')
    await page.getByRole('button', { name: 'Aceitar o pedido de Carla' }).tap()
    await expect(page.getByRole('list', { name: 'Os teus amigos' })).toContainText('Carla')

    await page.getByRole('button', { name: 'Criar um desafio' }).tap()
    await page.getByLabel('Nome do desafio').fill('Dezembro forte')
    await page.getByRole('checkbox', { name: 'Carla' }).check()
    await page.getByRole('button', { name: 'Criar desafio' }).tap()
    await expect(page.getByRole('list', { name: 'Classificação de Dezembro forte' })).toContainText('Tu (tu)')

    for (const tema of ['claro', 'escuro']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-tema', t), tema)
      // As cores têm uma transição de 200 ms: medir a meio dela dá contrastes falsos (falhou na CI, mais lenta).
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(r.violations, `axe (${tema})`).toEqual([])
    }
  })
})
