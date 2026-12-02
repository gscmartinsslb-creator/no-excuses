import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador, diasDeHoje } from './ajudas'

/* Editar o plano: mudar valores, trocar por outro exercício, reordenar; e a sugestão de carga. */

const nomesDoTreino = (page: Page) => page.locator('.exercise-head .exercise-name').allTextContents()

async function treinoCarregado(page: Page) {
  await expect.poll(async () => (await nomesDoTreino(page)).length).toBeGreaterThan(1)
  return nomesDoTreino(page)
}

test.describe('editar o plano', () => {
  test('mudar séries e descanso fica guardado depois de recarregar', async ({ page }) => {
    const { atualizacoesDoPlano } = await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByLabel('Carga em kg, série 1')).toBeVisible()
    await page.getByRole('button', { name: 'Mudar séries e descanso' }).tap()
    await page.getByLabel('Séries', { exact: true }).fill('6')
    await page.getByLabel('Descanso entre séries (segundos)').fill('120')
    await page.getByRole('button', { name: 'Guardar mudanças' }).tap()

    await expect(page.getByRole('button', { name: 'Guardar mudanças' })).toHaveCount(0)
    await expect(page.locator('.exercise-head').first()).toContainText('6 ×')
    expect(atualizacoesDoPlano[0]).toMatchObject({ p_sets: 6, p_rest: 120 })
    await page.reload()
    await expect(page.locator('.exercise-head').first()).toContainText('6 ×')
  })

  test('trocar por outro: o novo fica no mesmo lugar e continua lá depois de recarregar', async ({ page }) => {
    const { trocasDoPlano } = await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    const [primeiro, segundo] = await treinoCarregado(page)
    await page.getByRole('button', { name: 'Trocar por outro' }).tap()
    await expect(page.getByRole('heading', { name: 'Trocar exercício' })).toBeVisible()
    await page.getByLabel('Grupo muscular').selectOption('')
    await page.getByLabel('Pesquisar exercício').fill('scott')
    await page.getByRole('button', { name: /Rosca scott/ }).tap()
    await page.getByRole('button', { name: 'Trocar', exact: true }).tap()

    await expect.poll(() => nomesDoTreino(page)).toContain('Rosca scott')
    const depois = await nomesDoTreino(page)
    expect(depois[0]).toBe('Rosca scott')
    expect(depois[1]).toBe(segundo)
    expect(depois).not.toContain(primeiro)
    expect(trocasDoPlano[0]).toMatchObject({ p_new_key: 'rosca-scott' })
    await page.reload()
    expect((await treinoCarregado(page))[0]).toBe('Rosca scott')
  })

  test('descer passa o exercício para baixo e a ordem fica guardada', async ({ page }) => {
    const { reordenacoes } = await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    const [primeiro, segundo] = await treinoCarregado(page)
    await expect(page.getByRole('button', { name: 'Subir' })).toBeDisabled()
    await page.getByRole('button', { name: 'Descer' }).tap()

    await expect.poll(async () => (await nomesDoTreino(page))[0]).toBe(segundo)
    expect((await nomesDoTreino(page))[1]).toBe(primeiro)
    expect(reordenacoes).toHaveLength(1)
    await page.reload()
    expect((await treinoCarregado(page))[0]).toBe(segundo)
  })

  test('cabe no telemóvel, botões fáceis de tocar e sem falhas de acessibilidade', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByRole('group', { name: 'Editar o plano' })).toBeVisible()
    for (const botao of await page.locator('.plano-acoes .btn').all()) {
      expect((await botao.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(r.violations).toEqual([])
  })
})

test.describe('sugestão de carga', () => {
  test('mostra a sugestão a partir da última vez e usa-a como valor sugerido na carga', async ({ page }) => {
    // O primeiro exercício do treino mostrado depende do dia da semana: dá-se histórico aos dois possíveis.
    const antes = diasDeHoje(-7)
    await entrarComoUtilizador(page, {
      series: [1, 2, 3, 4].flatMap((n) =>
        ['supino-plano', 'remada-barra'].map((k) => ({ data: antes, exercicioKey: k, numero: n, reps: 20, pesoKg: 60 })),
      ),
    })
    await page.goto('/#/treino')
    await expect(page.locator('.sugestao')).toContainText('Hoje tenta 62,5 kg')
    await expect(page.locator('.sugestao')).toContainText('Regra simples, não substitui um treinador')
    await expect(page.getByLabel('Carga em kg, série 1')).toHaveAttribute('placeholder', '62.5')
  })
})
