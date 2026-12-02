import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

async function abrirFormulario(page: Page) {
  await page.goto('/#/treino')
  await page.getByRole('button', { name: 'Adicionar exercício meu' }).tap()
  await expect(page.getByRole('heading', { name: 'Novo exercício meu' })).toBeVisible()
}

async function criar(page: Page, nome = 'Remada no TRX', grupo = 'costas') {
  await page.getByLabel('Nome do exercício').fill(nome)
  await page.getByLabel('Grupo muscular').selectOption(grupo)
  await page.getByRole('button', { name: 'Guardar exercício' }).tap()
}

test.describe('criar um exercício meu', () => {
  test('aparece no treino e continua lá depois de recarregar', async ({ page }) => {
    const { proprios } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await criar(page)

    const cartao = page.getByRole('button', { name: /Remada no TRX/ })
    await expect(cartao).toBeVisible()
    await expect(cartao).toContainText('Exercício meu · 3 × 8-12')
    await expect(page.getByRole('heading', { name: 'Novo exercício meu' })).toHaveCount(0)
    expect(proprios).toHaveLength(1)

    await page.reload()
    await expect(page.getByRole('button', { name: /Remada no TRX/ })).toBeVisible()
  })

  test('só envia à base de dados o que o formulário pede (sem vídeo)', async ({ page }) => {
    const { adicoes } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await criar(page, 'Remada no TRX', 'costas')
    await expect(page.getByRole('button', { name: /Remada no TRX/ })).toBeVisible()
    expect(adicoes[0]).toMatchObject({ p_name: 'Remada no TRX', p_group: 'costas', p_video: null })
  })

  test('com dados inválidos mostra os erros e não pede nada ao servidor', async ({ page }) => {
    const { adicoes } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await page.getByRole('button', { name: 'Guardar exercício' }).tap()

    await expect(page.getByText('O nome precisa de pelo menos 2 caracteres.')).toBeVisible()
    await expect(page.getByText('Escolhe o grupo muscular.')).toBeVisible()
    expect(adicoes).toHaveLength(0)
  })

  test('cancelar fecha o formulário sem criar nada', async ({ page }) => {
    const { proprios } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await page.getByLabel('Nome do exercício').fill('Rascunho')
    await page.getByRole('button', { name: 'Cancelar' }).tap()
    await expect(page.getByRole('heading', { name: 'Novo exercício meu' })).toHaveCount(0)
    expect(proprios).toHaveLength(0)
  })

  test('o formulário cabe no telemóvel e os campos são fáceis de tocar', async ({ page }) => {
    await entrarComoUtilizador(page)
    await abrirFormulario(page)
    for (const campo of await page.locator('.exercicio-form input[type=text], .exercicio-form input[type=url], .exercicio-form select').all()) {
      const caixa = await campo.boundingBox()
      expect(caixa!.height).toBeGreaterThanOrEqual(44)
    }
    const transborda = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(transborda).toBe(false)
  })
})

test.describe('sem vídeos do YouTube', () => {
  test('o formulário não pede vídeo, nada tem «Ver vídeo» e o site não contacta o YouTube', async ({ page }) => {
    const pedidosAoYoutube: string[] = []
    await page.route(/youtube(-nocookie)?\.com/, (rota) => {
      pedidosAoYoutube.push(rota.request().url())
      return rota.abort()
    })
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByLabel('Repetições, série 1')).toBeVisible() // o supino vem aberto
    await expect(page.getByRole('button', { name: 'Ver vídeo' })).toHaveCount(0)
    await expect(page.locator('iframe')).toHaveCount(0)

    await page.getByRole('button', { name: 'Adicionar exercício meu' }).tap()
    await expect(page.getByLabel(/vídeo/i)).toHaveCount(0)
    expect(pedidosAoYoutube).toHaveLength(0)
  })
})

test.describe('usar e remover um exercício meu', () => {
  test('regista séries nele e continuam lá depois de recarregar', async ({ page }) => {
    const { series } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await criar(page)
    await page.getByRole('button', { name: /Remada no TRX/ }).tap()

    await page.getByLabel('Repetições, série 1').fill('10')
    await page.getByLabel('Repetições, série 2').tap() // sai da linha 1 (carga em branco conta como 0)
    await expect(page.getByText('Série 1 guardada')).toBeVisible()
    expect(series).toHaveLength(1)
    expect(series[0]?.exercicioKey).toMatch(/^u:[0-9a-f-]{36}$/)
    expect(series[0]).toMatchObject({ reps: 10, pesoKg: 0 })

    await page.reload()
    await page.getByRole('button', { name: /Remada no TRX/ }).tap()
    await expect(page.getByLabel('Repetições, série 1')).toHaveValue('10')
  })

  test('remover do plano pede confirmação e depois o exercício desaparece', async ({ page }) => {
    const { proprios } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await criar(page)
    await page.getByRole('button', { name: /Remada no TRX/ }).tap()

    await page.getByRole('button', { name: 'Remover do plano' }).tap()
    await expect(page.getByText(/Tirar «Remada no TRX» do teu plano/)).toBeVisible()
    await page.getByRole('button', { name: 'Remover do plano' }).tap()

    await expect(page.getByRole('button', { name: /Remada no TRX/ })).toHaveCount(0)
    expect(proprios).toHaveLength(0)
    await page.reload()
    await expect(page.getByRole('button', { name: /Remada no TRX/ })).toHaveCount(0)
  })

  test('cancelar a remoção mantém o exercício', async ({ page }) => {
    const { proprios } = await entrarComoUtilizador(page)
    await abrirFormulario(page)
    await criar(page)
    await page.getByRole('button', { name: /Remada no TRX/ }).tap()
    await page.getByRole('button', { name: 'Remover do plano' }).tap()
    await page.getByRole('button', { name: 'Cancelar' }).tap()
    await expect(page.getByRole('button', { name: /Remada no TRX/ })).toBeVisible()
    expect(proprios).toHaveLength(1)
  })

  test('os exercícios da biblioteca também têm botão de remover (ver biblioteca-plano.spec.ts)', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await expect(page.getByLabel('Carga em kg, série 1')).toBeVisible() // primeiro exercício aberto
    await expect(page.getByRole('button', { name: 'Remover do plano' })).toHaveCount(1)
  })
})
