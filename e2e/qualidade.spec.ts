import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador, simularServidorAuth } from './ajudas'

/** Violações de acessibilidade (contraste, nomes em falta, etc.) numa página já carregada. */
async function violacoes(page: Page) {
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

/** Regista tudo o que a política de segurança bloqueia (o teste corre sobre a versão que se publica). */
function vigiarBloqueios(page: Page) {
  const bloqueios: string[] = []
  page.on('console', (m) => {
    if (/content security policy/i.test(m.text())) bloqueios.push(m.text())
  })
  return bloqueios
}

test.describe('qualidade: acessibilidade e segurança do browser', () => {
  test('ecrã de entrada, criar conta e política de privacidade', async ({ page }) => {
    const bloqueios = vigiarBloqueios(page)
    await simularServidorAuth(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
    expect(await violacoes(page)).toEqual([])
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await page.getByText('Política de privacidade', { exact: true }).tap()
    await expect(page.getByText('Quem trata os teus dados')).toBeVisible()
    expect(await violacoes(page)).toEqual([])
    expect(bloqueios).toEqual([])
  })

  for (const aba of ['Sono', 'Corpo', 'Diário', 'Padrões']) {
    test(`Bem-estar: ${aba}`, async ({ page }) => {
      const bloqueios = vigiarBloqueios(page)
      await entrarComoUtilizador(page, { bemEstarConsentimento: true })
      await page.goto('/#/bem-estar')
      await page.getByRole('button', { name: aba, exact: true }).tap()
      await expect(page.getByRole('button', { name: aba, exact: true })).toHaveAttribute('aria-pressed', 'true')
      await page.waitForLoadState('networkidle')
      expect(await violacoes(page)).toEqual([])
      expect(bloqueios).toEqual([])
    })
  }

  for (const [nome, rota] of [
    ['Hoje', '/#/'],
    ['Treino', '/#/treino'],
    ['Comida', '/#/comida'],
    ['Bem-estar (consentimento)', '/#/bem-estar'],
    ['Motivação', '/#/motivacao'],
    ['Conquistas', '/#/conquistas'],
    ['Definições', '/#/definicoes'],
  ] as const) {
    test(`página ${nome}`, async ({ page }) => {
      const bloqueios = vigiarBloqueios(page)
      await entrarComoUtilizador(page)
      await page.goto(rota)
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(await violacoes(page)).toEqual([])
      expect(bloqueios).toEqual([])
    })
  }
})

test.describe('tema escuro: contraste e escolha', () => {
  test.use({ colorScheme: 'dark' })

  for (const [nome, rota] of [
    ['Hoje', '/#/'],
    ['Treino', '/#/treino'],
    ['Comida', '/#/comida'],
    ['Bem-estar (consentimento)', '/#/bem-estar'],
    ['Motivação', '/#/motivacao'],
    ['Conquistas', '/#/conquistas'],
    ['Definições', '/#/definicoes'],
  ] as const) {
    test(`escuro (segue o telemóvel): ${nome}`, async ({ page }) => {
      const bloqueios = vigiarBloqueios(page)
      await entrarComoUtilizador(page)
      await page.goto(rota)
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
      await page.waitForLoadState('networkidle')
      expect(await violacoes(page)).toEqual([])
      expect(bloqueios).toEqual([])
    })
  }

  test('ecrã de entrada e política em escuro', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
    expect(await violacoes(page)).toEqual([])
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await page.getByText('Política de privacidade', { exact: true }).tap()
    await expect(page.getByText('Quem trata os teus dados')).toBeVisible()
    expect(await violacoes(page)).toEqual([])
  })

  test('escolher «Claro» nas Definições vence o telemóvel, fica guardado e passa o contraste', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/definicoes')
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
    await page.getByRole('radio', { name: 'Claro' }).check()
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
    expect(await violacoes(page)).toEqual([])
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
    await page.getByRole('radio', { name: /Automático/ }).check()
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  })
})

test.describe('tema escuro: exercício com boneco', () => {
  test.use({ colorScheme: 'dark' })

  test('o boneco aberto no Treino passa o contraste em escuro', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/treino')
    await page.waitForLoadState('networkidle')
    // Nos dias sem treino não há exercícios nem boneco: nesses dias o teste não tem nada para verificar.
    test.skip((await page.locator('.boneco-tela').count()) === 0, 'sem exercícios hoje')
    expect(await violacoes(page)).toEqual([])
  })
})
