import { expect, test } from '@playwright/test'
import { diasDeHoje, entrarComoUtilizador, hojeIso } from './ajudas'

test.describe('marcar o treino', () => {
  test('fica guardado: sobrevive a recarregar a página', async ({ page }) => {
    const { treinos } = await entrarComoUtilizador(page)
    await page.goto('/')
    await expect(page.getByRole('banner')).toContainText('0 treinos seguidos')

    await page.getByRole('button', { name: 'Fui ao ginásio' }).tap()
    await expect(page.getByText('Treino registado')).toBeVisible()
    // O ecrã mostra o treino logo (antes de o servidor responder): espera-se pelo servidor.
    await expect.poll(() => treinos.map((t) => t.data)).toEqual([hojeIso()])

    await page.reload()
    await expect(page.getByText('Treino registado')).toBeVisible()
    await expect(page.getByRole('banner')).toContainText('1 treino seguido')
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toHaveCount(0)
  })

  test('"Desfazer" tira o treino e continua assim depois de recarregar', async ({ page }) => {
    const { treinos } = await entrarComoUtilizador(page, { treinos: [{ data: hojeIso() }] })
    await page.goto('/')
    await expect(page.getByText('Treino registado')).toBeVisible()

    await page.getByRole('button', { name: 'Desfazer' }).tap()
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
    await expect.poll(() => treinos.length).toBe(0)

    await page.reload()
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
    await expect(page.getByRole('banner')).toContainText('0 treinos seguidos')
  })

  test('se o servidor recusar, mostra o erro e não marca nada por engano', async ({ page }) => {
    const { treinos } = await entrarComoUtilizador(page, { falharAoMarcar: true })
    await page.goto('/')
    await page.getByRole('button', { name: 'Fui ao ginásio' }).tap()

    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
    await expect(page.getByRole('banner')).toContainText('0 treinos seguidos')
    expect(treinos).toHaveLength(0)
  })

  test('um treino com séries registadas não mostra "Desfazer"', async ({ page }) => {
    await entrarComoUtilizador(page, {
      treinos: [{ data: hojeIso() }],
      series: [{ data: hojeIso(), exercicioKey: 'supino-plano', numero: 1, reps: 8, pesoKg: 60 }],
    })
    await page.goto('/')
    await expect(page.getByText('Treino registado')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Desfazer' })).toHaveCount(0)
  })

  test('o streak e o XP vêm do histórico real', async ({ page }) => {
    await entrarComoUtilizador(page, {
      criadoEm: `${diasDeHoje(-20)}T09:00:00+00:00`,
      treinos: [{ data: hojeIso() }],
    })
    await page.goto('/')
    await expect(page.getByText('50/100 XP')).toBeVisible()
    await page.goto('/#/conquistas')
    await expect(page.getByText(/1 treino registado · 50 XP no total/)).toBeVisible()
  })
})

test.describe('registar séries', () => {
  async function abrirPrimeiroExercicio(page: import('@playwright/test').Page) {
    await page.goto('/#/treino')
    return page.getByLabel('Carga em kg, série 1')
  }

  test('guarda a série, aparece o visto e continua lá depois de recarregar', async ({ page }) => {
    const { series } = await entrarComoUtilizador(page)
    const carga = await abrirPrimeiroExercicio(page)
    await carga.fill('62,5')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('8')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap() // sai da linha 1

    await expect(page.getByText('Série 1 guardada')).toBeVisible()
    expect(series).toHaveLength(1)
    expect(series[0]).toMatchObject({ data: hojeIso(), numero: 1, reps: 8, pesoKg: 62.5 })

    await page.reload()
    await expect(page.getByLabel('Carga em kg, série 1')).toHaveValue('62.5')
    await expect(page.getByLabel(/^(Repetições|Segundos), série 1$/)).toHaveValue('8')
  })

  test('a primeira série registada marca o treino de hoje e faz subir o streak', async ({ page }) => {
    await entrarComoUtilizador(page)
    const carga = await abrirPrimeiroExercicio(page)
    await carga.fill('60')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('8')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap()
    await expect(page.getByText('Série 1 guardada')).toBeVisible()

    await expect(page.getByRole('banner')).toContainText('1 treino seguido')
    await page.goto('/#/')
    await expect(page.getByText('Treino registado')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Desfazer' })).toHaveCount(0) // já tem séries
  })

  test('guarda sozinha depois de parares de escrever (sem sair da linha)', async ({ page }) => {
    const { series } = await entrarComoUtilizador(page)
    const carga = await abrirPrimeiroExercicio(page)
    await carga.fill('60')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('8')
    await expect(page.getByText('Série 1 guardada')).toBeVisible({ timeout: 5000 })
    expect(series).toHaveLength(1)
  })

  test('dados inválidos mostram o erro e não guardam nada', async ({ page }) => {
    const { series } = await entrarComoUtilizador(page)
    const carga = await abrirPrimeiroExercicio(page)
    await carga.fill('abc')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('8')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap()

    await expect(page.getByRole('alert')).toContainText('A carga tem de ser um número entre 0 e 1000 kg')
    expect(series).toHaveLength(0)
  })

  test('apagar os dois campos apaga a série guardada', async ({ page }) => {
    const { series } = await entrarComoUtilizador(page)
    await page.goto('/#/treino')

    await page.getByLabel('Carga em kg, série 1').fill('60')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('8')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap()
    await expect(page.getByText('Série 1 guardada')).toBeVisible()
    expect(series).toHaveLength(1)

    await page.getByLabel('Carga em kg, série 1').fill('')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap()
    await expect.poll(() => series.length).toBe(0)
    await expect(page.getByText('Série 1 guardada')).toHaveCount(0)
  })

  test('mostra a última vez e o gráfico de progressão do histórico', async ({ page }) => {
    await entrarComoUtilizador(page, {
      historico: ['supino-plano', 'remada-barra'].flatMap((exercicioKey) => [
        { exercicioKey, data: diasDeHoje(-14), pesoKg: 55, reps: 8 },
        { exercicioKey, data: diasDeHoje(-7), pesoKg: 60, reps: 8 },
      ]),
    })
    await page.goto('/#/treino')
    await expect(page.getByText('Última vez: 60 kg × 8')).toBeVisible()
    await expect(page.getByRole('img', { name: /de 55 kg para 60 kg em 2 treinos/ })).toBeVisible()
  })

  test('os campos são fáceis de tocar e não há scroll horizontal', async ({ page }) => {
    await entrarComoUtilizador(page)
    await abrirPrimeiroExercicio(page)
    for (const campo of await page.getByRole('textbox').all()) {
      const caixa = await campo.boundingBox()
      expect(caixa!.height).toBeGreaterThanOrEqual(44)
    }
    const transborda = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(transborda).toBe(false)
  })
})
