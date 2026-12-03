import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { simularServidorAuth } from './ajudas'

// A apresentação ainda não foi vista: é por aí que o treinador chega.
test.use({ storageState: { cookies: [], origins: [] } })

async function violacoes(page: Page) {
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

function vigiarBloqueios(page: Page) {
  const bloqueios: string[] = []
  page.on('console', (m) => {
    if (/content security policy/i.test(m.text())) bloqueios.push(m.text())
  })
  return bloqueios
}

async function esperarTransicoes(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
}

test.describe('demonstração do painel do treinador', () => {
  test('um clique na apresentação abre a demonstração, sem conta e sem pedidos ao servidor', async ({ page }) => {
    const bloqueios = vigiarBloqueios(page)
    await simularServidorAuth(page)
    const pedidosAoServidor: string[] = []
    page.on('request', (r) => {
      if (/supabase\.co/.test(r.url()) && !/auth\/v1\/(session|user)/.test(r.url())) pedidosAoServidor.push(r.url())
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Experimentar já, sem conta' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Os teus alunos' })).toBeVisible()
    await expect(page.getByRole('note')).toContainText('dados inventados')
    await expect(page.getByRole('button', { name: 'Rui Fontes' })).toBeVisible()
    expect(pedidosAoServidor).toEqual([])
    expect(await violacoes(page)).toEqual([])
    expect(bloqueios).toEqual([])
  })

  test('o endereço direto /#/demo abre a demonstração e «Sair» volta à apresentação', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/#/demo')
    await expect(page.getByRole('heading', { level: 1, name: 'Os teus alunos' })).toBeVisible()
    await page.getByRole('button', { name: 'Sair da demonstração' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: /Sem desculpas/ })).toBeVisible()
  })

  test('cada secção de um aluno passa o axe e cabe no ecrã sem scroll lateral da página', async ({ page }) => {
    const bloqueios = vigiarBloqueios(page)
    await simularServidorAuth(page)
    await page.goto('/#/demo')
    await page.getByRole('button', { name: 'Hugo Valente' }).tap()
    for (const aba of ['Resumo', 'Treinos', 'Força', 'Corpo e sono', 'Comida']) {
      await page.getByRole('button', { name: aba, exact: true }).tap()
      await expect(page.getByRole('button', { name: aba, exact: true })).toHaveAttribute('aria-pressed', 'true')
      await esperarTransicoes(page)
      expect(await violacoes(page), aba).toEqual([])
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sobra, `scroll lateral em ${aba}`).toBeLessThanOrEqual(0)
    }
    expect(bloqueios).toEqual([])
  })
})

test.describe('demonstração do treinador em escuro', () => {
  test.use({ colorScheme: 'dark' })

  test('lista e um aluno passam o axe (contraste)', async ({ page }) => {
    await simularServidorAuth(page)
    await page.goto('/#/demo')
    await expect(page.getByRole('heading', { level: 1, name: 'Os teus alunos' })).toBeVisible()
    await esperarTransicoes(page)
    expect(await violacoes(page)).toEqual([])
    await page.getByRole('button', { name: 'Inês Calado' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Inês Calado' })).toBeVisible()
    await esperarTransicoes(page)
    expect(await violacoes(page)).toEqual([])
  })
})
