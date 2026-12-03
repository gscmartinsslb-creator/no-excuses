import { expect, test, type Page } from '@playwright/test'
import { diasDeHoje, entrarComoUtilizador } from './ajudas'

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Um histórico com um recorde em cada um dos primeiros exercícios possíveis (supino e remada). */
const historicoComRecorde = () => [
  { exercicioKey: 'supino-plano', data: diasDeHoje(-14), pesoKg: 60, reps: 8 },
  { exercicioKey: 'supino-plano', data: diasDeHoje(-7), pesoKg: 62.5, reps: 6 },
  { exercicioKey: 'remada-barra', data: diasDeHoje(-14), pesoKg: 50, reps: 8 },
  { exercicioKey: 'remada-barra', data: diasDeHoje(-7), pesoKg: 52.5, reps: 6 },
]

async function semScrollHorizontal(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
}

test.describe('frases favoritas na conta', () => {
  test('guardar fica na conta e continua lá depois de recarregar', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/motivacao')
    await expect(page.getByText('Ainda não guardaste nenhuma frase')).toBeVisible()

    await page.getByRole('button', { name: 'Guardar' }).tap()
    await expect(page.getByRole('button', { name: 'Guardada' })).toHaveAttribute('aria-pressed', 'true')
    expect(dados.favoritosAtuais()).toHaveLength(1)

    await page.reload()
    await expect(page.getByRole('button', { name: 'Guardada' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Frases favoritas' }).getByRole('listitem')).toHaveCount(1)
  })

  test('as favoritas que já existiam aparecem logo, e dá para tirar da lista', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { favoritos: ['q7', 'q3'] })
    await page.goto('/#/motivacao')
    await expect(page.getByRole('list', { name: 'Frases favoritas' }).getByRole('listitem')).toHaveCount(2)

    await page.getByRole('button', { name: /^Tirar das favoritas/ }).first().tap()
    await expect(page.getByRole('list', { name: 'Frases favoritas' }).getByRole('listitem')).toHaveCount(1)
    expect(dados.favoritosAtuais()).toEqual(['q3'])
  })

  test('se o servidor recusar, mostra o erro e o coração volta atrás', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { falharAoFavoritar: true })
    await page.goto('/#/motivacao')
    await page.getByRole('button', { name: 'Guardar' }).tap()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardar' })).toHaveAttribute('aria-pressed', 'false')
    expect(dados.favoritosAtuais()).toHaveLength(0)
  })

  test('a frase do dia é a mesma depois de recarregar e "Outra frase" muda-a', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/motivacao')
    await expect(page.getByText('Frase do dia')).toBeVisible()
    const doDia = await page.locator('.quote-text').textContent()
    await page.getByRole('button', { name: 'Outra frase' }).tap()
    await expect(page.locator('.quote-text')).not.toHaveText(doDia ?? '')
    await page.reload()
    await expect(page.locator('.quote-text')).toHaveText(doDia ?? '')
  })

  test('cabe no ecrã do telemóvel', async ({ page }) => {
    await entrarComoUtilizador(page, { favoritos: ['q1', 'q2', 'q3'] })
    await page.goto('/#/motivacao')
    await expect(page.getByRole('list', { name: 'Frases favoritas' }).getByRole('listitem')).toHaveCount(3)
    expect(await semScrollHorizontal(page)).toBe(true)
  })
})

test.describe('recordes e conquistas', () => {
  test('o ecrã Conquistas mostra o recorde, a medalha e o gráfico das semanas', async ({ page }) => {
    await entrarComoUtilizador(page, { historico: historicoComRecorde() })
    await page.goto('/#/conquistas')

    const lista = page.getByRole('list', { name: 'Recordes mais recentes' })
    await expect(lista.getByRole('listitem')).toHaveCount(2)
    await expect(lista).toContainText(`62,5 kg × 6 · antes 60 kg · ${ddmm(diasDeHoje(-7))}`)

    await expect(page.locator('.badge-name', { hasText: 'Novo recorde' }).locator('..')).toContainText('Conquistada')
    await expect(page.getByRole('img', { name: /Treinos por semana nas últimas 8 semanas/ })).toBeVisible()
    expect(await semScrollHorizontal(page)).toBe(true)
  })

  test('sem recordes explica como se ganham', async ({ page }) => {
    await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await expect(page.getByText(/Ainda não bateste nenhum recorde/)).toBeVisible()
  })

  test('o Treino mostra o recorde do exercício aberto e o gráfico com os recordes marcados', async ({ page }) => {
    await entrarComoUtilizador(page, { historico: historicoComRecorde() })
    await page.goto('/#/treino')
    await expect(page.getByText(/^Recorde: 62,5 kg|^Recorde: 52,5 kg/)).toBeVisible()
    await expect(page.getByRole('img', { name: /Carga: de \d+ kg para \d+(,5)? kg em 2 treinos/ })).toBeVisible()
    await expect(page.getByText('Os pontos laranja são recordes.')).toBeVisible()
  })

  test('bater um recorde hoje faz aparecê-lo em Conquistas, sem recarregar a página', async ({ page }) => {
    await entrarComoUtilizador(page, { historico: historicoComRecorde() })
    await page.goto('/#/treino')
    await page.getByLabel('Carga em kg, série 1').fill('100')
    await page.getByLabel(/^(Repetições|Segundos), série 1$/).fill('5')
    await page.getByLabel(/^(Repetições|Segundos), série 2$/).first().tap()
    await expect(page.getByText('Série 1 guardada')).toBeVisible()

    await page.getByRole('link', { name: 'Conquistas' }).tap()
    const lista = page.getByRole('list', { name: 'Recordes mais recentes' })
    await expect(lista.getByRole('listitem').first()).toContainText('100 kg × 5', { timeout: 8000 })
  })
})
