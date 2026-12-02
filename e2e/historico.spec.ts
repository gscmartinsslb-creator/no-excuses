import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { entrarComoUtilizador, hojeIso } from './ajudas'

/* Calendário de treinos, notas por exercício e dia, séries por músculo (Fase 3). */

test.describe('histórico e calendário', () => {
  test('o calendário marca o treino de hoje e mostra as séries ao tocar no dia', async ({ page }) => {
    const hoje = hojeIso()
    await entrarComoUtilizador(page, {
      treinos: [{ data: hoje, planoDia: 'Empurrar' }],
      series: [{ data: hoje, exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }],
    })
    await page.goto('/#/conquistas')
    const celula = page.getByRole('button', { name: /com treino, hoje/ })
    await expect(celula).toBeVisible()
    await celula.tap()
    const detalhe = page.getByLabel(/^Detalhe de /)
    await expect(detalhe.getByText('Supino plano com barra')).toBeVisible()
    await expect(detalhe.getByText('60 kg × 8')).toBeVisible()
    await page.waitForLoadState('networkidle')
    const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(resultado.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })

  test('uma nota escrita no ecrã Treino aparece no calendário desse dia', async ({ page }) => {
    const hoje = hojeIso()
    await entrarComoUtilizador(page, {
      treinos: [{ data: hoje, planoDia: 'Treino' }],
      series: [{ data: hoje, exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }],
    })
    await page.goto('/#/treino')
    // O ecrã Treino mostra os exercícios do dia: se o primeiro for outro, a nota fica nele e o teste procura-o.
    const campo = page.getByLabel('Nota').first()
    await expect(campo).toBeVisible()
    await campo.fill('Banco na 3.ª marca')
    await campo.blur()
    await expect(page.getByText('Nota guardada').first()).toBeVisible()

    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: /hoje/ }).first().tap()
    const valores = () => page.getByLabel(/^Detalhe de /).locator('textarea').evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value))
    await expect.poll(valores).toContain('Banco na 3.ª marca')
  })
})
