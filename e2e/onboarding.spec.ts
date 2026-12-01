import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

const continuar = (page: Page) => page.getByRole('button', { name: 'Continuar' })

/** Responde ao questionário até à revisão (corpo saltado). */
async function responder(page: Page) {
  await page.getByRole('radio', { name: /Ganhar músculo/ }).tap()
  await continuar(page).tap()
  await page.getByRole('radio', { name: /Intermédio/ }).tap()
  await continuar(page).tap()
  await page.getByRole('radio', { name: '2', exact: true }).tap()
  await continuar(page).tap()
  await page.getByRole('radio', { name: /Ginásio completo/ }).tap()
  await continuar(page).tap()
  await page.getByRole('radio', { name: /6 exercícios/ }).tap()
  await continuar(page).tap()
  await page.getByRole('button', { name: 'Saltar este passo' }).tap()
  await continuar(page).tap()
}

test.describe('conta nova (questionário por fazer)', () => {
  test('mostra o questionário em vez da app', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: false })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toHaveCount(0)
  })

  test('as páginas internas também ficam atrás do questionário', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: false })
    for (const rota of ['/#/treino', '/#/conquistas', '/#/motivacao']) {
      await page.goto(rota)
      await expect(page.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeVisible()
    }
  })

  test('não deixa avançar sem escolher', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: false })
    await page.goto('/')
    await continuar(page).tap()
    await expect(page.getByRole('alert')).toHaveText('Escolhe um objetivo para continuar.')
    await expect(page.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toBeVisible()
  })

  test('percorre tudo, mostra o plano, guarda e abre a app', async ({ page }) => {
    const { guardados } = await entrarComoUtilizador(page, { onboardingConcluido: false })
    await page.goto('/')
    await responder(page)

    await expect(page.getByRole('heading', { level: 1, name: 'O teu plano está pronto' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Terça-feira · Corpo inteiro A/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Quinta-feira · Corpo inteiro B/ })).toBeVisible()

    await page.getByRole('button', { name: 'Confirmar e começar' }).tap()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()

    expect(guardados).toHaveLength(1)
    expect(guardados[0]!.p_profile).toMatchObject({
      goal: 'musculo',
      level: 'intermedio',
      days_per_week: 2,
      equipment: 'ginasio',
      session_minutes: 60,
      body_consent: false,
    })
    expect(guardados[0]!.p_profile).not.toHaveProperty('age')
    expect(guardados[0]!.p_plan.days).toHaveLength(2)
  })

  test('guarda os dados do corpo só com consentimento', async ({ page }) => {
    const { guardados } = await entrarComoUtilizador(page, { onboardingConcluido: false })
    await page.goto('/')
    await page.getByRole('radio', { name: /Ganhar músculo/ }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: /Intermédio/ }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: '2', exact: true }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: /Ginásio completo/ }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: /6 exercícios/ }).tap()
    await continuar(page).tap()

    await page.getByLabel('Idade', { exact: true }).fill('30')
    await page.getByLabel('Altura (cm)', { exact: true }).fill('180')
    await page.getByLabel('Peso (kg)', { exact: true }).fill('80,5')
    await page.getByRole('radio', { name: 'Masculino' }).tap()
    await continuar(page).tap()
    await expect(page.getByText(/tens de dar o teu consentimento/)).toBeVisible()

    await page.getByRole('checkbox', { name: /Consinto/ }).tap()
    await continuar(page).tap()
    await page.getByRole('button', { name: 'Confirmar e começar' }).tap()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()

    expect(guardados[0]!.p_profile).toMatchObject({
      body_consent: true,
      age: 30,
      height_cm: 180,
      weight_kg: 80.5,
      sex: 'masculino',
    })
  })

  test('se o servidor recusar, mostra o erro e continua na revisão', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: false, falharAoGuardar: true })
    await page.goto('/')
    await responder(page)
    await page.getByRole('button', { name: 'Confirmar e começar' }).tap()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'O teu plano está pronto' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Confirmar e começar' })).toBeEnabled()
  })

  test('nenhum passo tem scroll horizontal e os botões são fáceis de tocar', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: false })
    await page.goto('/')

    const semTransbordo = async (contexto: string) => {
      const transborda = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(transborda, `scroll horizontal em ${contexto}`).toBe(false)
    }

    await semTransbordo('objetivo')
    for (const botao of await page.getByRole('radio').all()) {
      const caixa = await botao.boundingBox()
      expect(caixa!.height).toBeGreaterThanOrEqual(44)
    }
    await page.getByRole('radio', { name: /Ganhar músculo/ }).tap()
    await continuar(page).tap()
    await semTransbordo('nível')
    await page.getByRole('radio', { name: /Intermédio/ }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: '4', exact: true }).tap()
    await semTransbordo('dias')
    for (const dia of await page.getByRole('checkbox').all()) {
      const caixa = await dia.boundingBox()
      expect(caixa!.height).toBeGreaterThanOrEqual(44)
    }
    await continuar(page).tap()
    await page.getByRole('radio', { name: /Ginásio completo/ }).tap()
    await continuar(page).tap()
    await page.getByRole('radio', { name: /7 exercícios/ }).tap()
    await continuar(page).tap()
    await semTransbordo('corpo')
    await page.getByRole('button', { name: 'Saltar este passo' }).tap()
    await continuar(page).tap()
    await semTransbordo('revisão (4 dias, 7 exercícios)')
  })
})

test.describe('conta com o questionário feito', () => {
  test('vai direta para a app e mostra o plano guardado', async ({ page }) => {
    await entrarComoUtilizador(page, { onboardingConcluido: true })
    await page.goto('/#/treino')
    // O plano de teste tem treino à terça (Empurrar) e quinta (Puxar).
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/treino/i)
    await expect(page.getByRole('heading', { level: 1, name: 'Qual é o teu objetivo?' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Supino plano com barra|Remada com barra/ })).toBeVisible()
  })
})
