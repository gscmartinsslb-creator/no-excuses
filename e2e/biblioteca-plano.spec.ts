import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

/* Adicionar exercícios da biblioteca ao treino e tirar qualquer exercício do plano. */

/** Os nomes dos exercícios do treino mostrado (o dia depende do dia da semana em que o teste corre). */
const nomesDoTreino = (page: Page) => page.locator('.exercise-head .exercise-name').allTextContents()

/** Espera que o treino tenha carregado e devolve os nomes. */
async function treinoCarregado(page: Page) {
  await expect.poll(async () => (await nomesDoTreino(page)).length).toBeGreaterThan(1)
  return nomesDoTreino(page)
}

async function abrirBiblioteca(page: Page) {
  await page.goto('/#/treino')
  await page.getByRole('button', { name: 'Adicionar da biblioteca' }).tap()
  await expect(page.getByRole('heading', { name: 'Adicionar da biblioteca' })).toBeVisible()
}

test.describe('adicionar da biblioteca', () => {
  test('escolher, ver o boneco, juntar ao treino e continuar lá depois de recarregar', async ({ page }) => {
    const { adicoesBiblioteca } = await entrarComoUtilizador(page)
    await abrirBiblioteca(page)

    await page.getByLabel('Pesquisar exercício').fill('scott')
    await page.getByRole('button', { name: /Rosca scott/ }).tap()
    await expect(page.getByRole('heading', { name: 'Rosca scott' })).toBeVisible()
    await expect(page.locator('.exercicio-form').getByRole('img', { name: /Ilustração animada do exercício/ })).toBeVisible()

    await page.getByRole('button', { name: 'Juntar ao treino' }).tap()
    await expect(page.getByRole('button', { name: /Rosca scott/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Adicionar da biblioteca' })).toHaveCount(0)
    expect(adicoesBiblioteca[0]).toMatchObject({ p_exercise_key: 'rosca-scott', p_sets: 3, p_reps_min: 10, p_reps_max: 15, p_rest: 60 })

    await page.reload()
    await expect(page.getByRole('button', { name: /Rosca scott/ })).toBeVisible()
  })

  test('os exercícios que já estão no dia não aparecem na lista', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    const nomes = await treinoCarregado(page)
    await page.getByRole('button', { name: 'Adicionar da biblioteca' }).tap()
    const lista = page.getByRole('list', { name: 'Exercícios da biblioteca' })
    await expect(lista.getByRole('button', { name: /Rosca scott/ })).toBeVisible()
    for (const nome of nomes) {
      await expect(lista.getByText(nome, { exact: true })).toHaveCount(0)
    }
  })

  test('com dados inválidos mostra o erro e não pede nada ao servidor', async ({ page }) => {
    const { adicoesBiblioteca } = await entrarComoUtilizador(page)
    await abrirBiblioteca(page)
    await page.getByRole('button', { name: /Rosca scott/ }).tap()
    await page.getByLabel('Séries', { exact: true }).fill('0')
    await page.getByRole('button', { name: 'Juntar ao treino' }).tap()
    await expect(page.getByText('As séries têm de ser um número inteiro entre 1 e 10.')).toBeVisible()
    expect(adicoesBiblioteca).toHaveLength(0)
  })

  test('cabe no telemóvel, é fácil de tocar e não tem falhas de acessibilidade', async ({ page }) => {
    await entrarComoUtilizador(page)
    await abrirBiblioteca(page)

    const transborda = () =>
      page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(await transborda()).toBe(false)
    for (const campo of await page.locator('.exercicio-form input, .exercicio-form select').all()) {
      expect((await campo.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    for (const botao of await page.locator('.lista-escolha').all()) {
      expect((await botao.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    const lista = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(lista.violations).toEqual([])

    await page.getByRole('button', { name: /Rosca scott/ }).tap()
    expect(await transborda()).toBe(false)
    const detalhe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(detalhe.violations).toEqual([])
  })
})

test.describe('tirar um exercício do plano', () => {
  test('um exercício da biblioteca sai com confirmação e não volta ao recarregar', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByLabel('Carga em kg, série 1')).toBeVisible() // o primeiro vem aberto
    const [primeiro, segundo] = await treinoCarregado(page)

    await page.getByRole('button', { name: 'Remover do plano' }).tap()
    await expect(page.getByText(`Tirar «${primeiro}» do teu plano`, { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Remover do plano' }).tap()

    await expect.poll(() => nomesDoTreino(page)).not.toContain(primeiro)
    await page.reload()
    expect(await treinoCarregado(page)).not.toContain(primeiro)
    expect(await nomesDoTreino(page)).toContain(segundo)
  })

  test('depois de tirar, o exercício volta a aparecer na biblioteca', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByLabel('Carga em kg, série 1')).toBeVisible()
    const [primeiro] = await treinoCarregado(page)
    await page.getByRole('button', { name: 'Remover do plano' }).tap()
    await page.getByRole('button', { name: 'Remover do plano' }).tap()
    await expect.poll(() => nomesDoTreino(page)).not.toContain(primeiro)

    await page.getByRole('button', { name: 'Adicionar da biblioteca' }).tap()
    await page.getByLabel('Pesquisar exercício').fill(primeiro!)
    await expect(
      page.getByRole('list', { name: 'Exercícios da biblioteca' }).getByRole('button', { name: new RegExp(primeiro!) }),
    ).toBeVisible()
  })
})
