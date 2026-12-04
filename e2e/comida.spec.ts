import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador, hojeIso } from './ajudas'

const semScrollHorizontal = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

async function adicionarFrango(page: Page, refeicao = 'almoço') {
  await page.getByRole('button', { name: `Adicionar ao ${refeicao}` }).tap()
  await page.getByLabel('Procurar alimento').fill('frango')
  await page.getByRole('button', { name: /Peito de frango grelhado/ }).tap()
  await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()
}

test.describe('registar comida', () => {
  test('um alimento da tabela fica registado e sobrevive a recarregar', async ({ page }) => {
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await adicionarFrango(page)

    const lista = page.getByRole('list', { name: 'Alimentos: Almoço' })
    await expect(lista).toContainText('150 g · 248 kcal · 46,5 g prot.')
    expect(comida).toHaveLength(1)
    expect(comida[0]).toMatchObject({ data: hojeIso(), refeicao: 'almoco', calorias: 248, proteinaG: 46.5 })

    await page.reload()
    await expect(page.getByRole('list', { name: 'Alimentos: Almoço' })).toContainText('Peito de frango grelhado')
    await expect(page.getByRole('region', { name: 'Total do dia' })).toContainText('248 kcal · 46,5 g de proteína')
  })

  test('um alimento escrito à mão', async ({ page }) => {
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByRole('button', { name: 'Escrever à mão' }).tap()
    await page.getByLabel('Nome do alimento').fill('Bolo caseiro')
    await page.getByLabel('Calorias (kcal)').fill('320')
    await page.getByLabel('Proteína (g)').fill('5,5')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()
    await expect(page.getByRole('list', { name: 'Alimentos: Lanche' })).toContainText('Bolo caseiro')
    expect(comida[0]).toMatchObject({ nome: 'Bolo caseiro', gramas: null, calorias: 320, proteinaG: 5.5 })
  })

  test('apagar tira o alimento e continua apagado depois de recarregar', async ({ page }) => {
    const { comida } = await entrarComoUtilizador(page, {
      comida: [{ data: hojeIso(), refeicao: 'jantar', nome: 'Ovos', gramas: 100, calorias: 155, proteinaG: 13 }],
    })
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Apagar Ovos' }).tap()
    await expect(page.getByText('Ovos')).toHaveCount(0)
    expect(comida).toHaveLength(0)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Comida' })).toBeVisible()
    await expect(page.getByText('Ovos')).toHaveCount(0)
  })

  test('com dados inválidos mostra os erros e não pede nada ao servidor', async ({ page }) => {
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao almoço' }).tap()
    await page.getByRole('button', { name: 'Escrever à mão' }).tap()
    await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()
    await expect(page.getByText('Escreve o nome do alimento.')).toBeVisible()
    expect(comida).toHaveLength(0)
  })
})

test.describe('metas diárias', () => {
  test('sugestão com os dados do corpo, edição e persistência', async ({ page }) => {
    const dados = await entrarComoUtilizador(page, { comCorpo: true })
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Definir metas' }).tap()
    await expect(page.getByText(/sugerimos 2700 kcal e 145 g de proteína/)).toBeVisible()
    await page.getByRole('button', { name: 'Usar a sugestão' }).tap()
    await page.getByRole('button', { name: 'Guardar metas' }).tap()

    await expect(page.getByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuemax', '2700')
    expect(dados.metasAtuais()).toEqual({ calorias: 2700, proteinaG: 145 })

    await page.reload()
    await expect(page.getByRole('progressbar', { name: 'Proteína' })).toHaveAttribute('aria-valuemax', '145')
  })

  test('sem dados do corpo não há sugestão e as metas escrevem-se à mão', async ({ page }) => {
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Definir metas' }).tap()
    await expect(page.getByText(/Não deste os teus dados do corpo/)).toBeVisible()
    await page.getByLabel('Calorias por dia (kcal)').fill('2500')
    await page.getByLabel('Proteína por dia (g)').fill('160')
    await page.getByRole('button', { name: 'Guardar metas' }).tap()
    await expect(page.getByRole('progressbar', { name: 'Calorias' })).toBeVisible()
    expect(dados.metasAtuais()).toEqual({ calorias: 2500, proteinaG: 160 })
  })

  test('o progresso acompanha o que registas', async ({ page }) => {
    await entrarComoUtilizador(page, { metas: { calorias: 2500, proteinaG: 160 } })
    await page.goto('/#/comida')
    await expect(page.getByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuetext', '0 de 2500 kcal')
    await adicionarFrango(page)
    await expect(page.getByRole('progressbar', { name: 'Calorias' })).toHaveAttribute('aria-valuetext', '248 de 2500 kcal')
  })
})

test('o ecrã Comida e a barra de 6 separadores cabem no telemóvel', async ({ page }) => {
  await entrarComoUtilizador(page, {
    metas: { calorias: 2500, proteinaG: 160 },
    comida: [{ data: hojeIso(), refeicao: 'almoco', nome: 'Peito de frango grelhado com um nome bem comprido', gramas: 150, calorias: 248, proteinaG: 46.5 }],
  })
  await page.goto('/#/comida')
  await expect(page.getByRole('list', { name: 'Alimentos: Almoço' })).toBeVisible()
  expect(await semScrollHorizontal(page)).toBe(true)
  const tabs = page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link')
  await expect(tabs).toHaveCount(6)
  const caixas = await Promise.all((await tabs.all()).map((t) => t.boundingBox()))
  for (const caixa of caixas) {
    expect(caixa!.width).toBeGreaterThanOrEqual(44)
    expect(caixa!.height).toBeGreaterThanOrEqual(44)
  }
  // Todos na mesma linha (nenhum "caiu" para uma segunda linha).
  expect(new Set(caixas.map((c) => Math.round(c!.y))).size).toBe(1)
})

test.describe('Open Food Facts', () => {
  /** Simula o Open Food Facts (o browser exige os cabeçalhos CORS, como os verdadeiros). */
  async function simularOff(page: Page, opcoes: { semValores?: boolean } = {}) {
    const pedidos: string[] = []
    const cors = { 'access-control-allow-origin': '*' }
    await page.route('https://search.openfoodfacts.org/**', (rota) => {
      pedidos.push(rota.request().url())
      return rota.fulfill({
        status: 200, headers: cors, contentType: 'application/json',
        body: JSON.stringify({ hits: [{ code: '5601009969135', product_name: 'Iogurte Grego', brands: ['xx:pingo-doce'] }] }),
      })
    })
    await page.route('https://world.openfoodfacts.org/**', (rota) => {
      pedidos.push(rota.request().url())
      const nutriments = opcoes.semValores ? {} : { 'energy-kcal_100g': 98, proteins_100g: 3.3 }
      return rota.fulfill({
        status: 200, headers: cors, contentType: 'application/json',
        body: JSON.stringify({ status: 1, product: { product_name: 'Iogurte Grego', brands: 'Pingo Doce', nutriments, serving_quantity: 125 } }),
      })
    })
    return pedidos
  }

  async function pesquisar(page: Page) {
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByLabel('Procurar alimento').fill('iogurte grego')
    await page.getByRole('button', { name: 'Procurar no Open Food Facts' }).tap()
  }

  test('só pesquisa ao tocar no botão e regista o produto com os valores certos', async ({ page }) => {
    const pedidos = await simularOff(page)
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByLabel('Procurar alimento').fill('iogurte grego')
    expect(pedidos).toHaveLength(0) // escrever não pesquisa

    await page.getByRole('button', { name: 'Procurar no Open Food Facts' }).tap()
    await expect(page.getByText(/© Open Food Facts contributors/)).toBeVisible()
    expect(decodeURIComponent(pedidos[0]!)).toContain('iogurte grego countries:"en:portugal"')

    await page.getByRole('button', { name: /Iogurte Grego \(pingo doce\)/ }).tap()
    await expect(page.getByLabel('Quantidade em gramas')).toHaveValue('125')
    await expect(page.getByRole('status')).toContainText('123 kcal · 4,1 g de proteína')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()

    await expect(page.getByRole('list', { name: 'Alimentos: Lanche' })).toContainText('123 kcal')
    // O nome guardado vem da ficha do produto (a marca com maiúsculas), não da lista da pesquisa.
    expect(comida[0]).toMatchObject({ nome: 'Iogurte Grego (Pingo Doce)', gramas: 125, calorias: 123, proteinaG: 4.1 })
  })

  test('código de barras escrito: encontra o produto e regista-o', async ({ page }) => {
    const pedidos = await simularOff(page)
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByRole('button', { name: 'Ler código de barras' }).tap()
    await page.getByLabel('Ou escreve o código').fill('5601 0099 69135')
    await page.getByRole('button', { name: 'Procurar código' }).tap()
    await expect.poll(() => pedidos.some((u) => u.includes('/api/v2/product/5601009969135.json'))).toBe(true)

    await expect(page.getByLabel('Quantidade em gramas')).toHaveValue('125')
    await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()
    await expect(page.getByRole('list', { name: 'Alimentos: Lanche' })).toContainText('123 kcal')
    expect(comida).toHaveLength(1)
  })

  test('com câmara (simulada no browser): lê o código sozinho e desliga a câmara', async ({ page }) => {
    await simularOff(page)
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>
      w.__camaraParada = false
      w.BarcodeDetector = class {
        async detect() {
          return [{ rawValue: '5601009969135' }]
        }
      }
      const faixa = { stop: () => { w.__camaraParada = true } }
      const fluxo = new MediaStream()
      fluxo.getTracks = () => [faixa as unknown as MediaStreamTrack]
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: async () => fluxo },
      })
    })
    await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByRole('button', { name: 'Ler código de barras' }).tap()
    await page.getByRole('button', { name: 'Abrir a câmara' }).tap()

    await expect(page.getByLabel('Quantidade em gramas')).toHaveValue('125', { timeout: 8000 })
    expect(await page.evaluate(() => (window as unknown as Record<string, boolean>).__camaraParada)).toBe(true)
  })

  test('código desconhecido: mostra a mensagem e deixa escrever os valores à mão', async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (rota) =>
      rota.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ status: 0 }) }),
    )
    await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await page.getByRole('button', { name: 'Adicionar ao lanche' }).tap()
    await page.getByRole('button', { name: 'Ler código de barras' }).tap()
    await page.getByLabel('Ou escreve o código').fill('0000000000000')
    await page.getByRole('button', { name: 'Procurar código' }).tap()
    await expect(page.getByRole('alert')).toContainText('Não encontrámos este código')
  })
  test('produto sem valores nutricionais pede para escrever à mão', async ({ page }) => {
    await simularOff(page, { semValores: true })
    await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await pesquisar(page)
    await page.getByRole('button', { name: /Iogurte Grego/ }).tap()
    await expect(page.getByRole('alert')).toContainText('não tem valores nutricionais completos')
  })

  test('se o Open Food Facts estiver em baixo, a app continua a funcionar', async ({ page }) => {
    await page.route('https://search.openfoodfacts.org/**', (rota) =>
      rota.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '' }),
    )
    await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await pesquisar(page)
    await expect(page.getByRole('alert')).toContainText('está ocupado')
    await page.getByRole('button', { name: 'Escrever à mão' }).tap()
    await expect(page.getByLabel('Nome do alimento')).toBeVisible()
  })
})
test.describe('recentes', () => {
  test('o que registaste aparece em «Recentes» e repete-se com um toque noutra refeição', async ({ page }) => {
    const { comida } = await entrarComoUtilizador(page)
    await page.goto('/#/comida')
    await adicionarFrango(page)
    await expect(page.getByRole('list', { name: 'Alimentos: Almoço' })).toContainText('Peito de frango grelhado')

    await page.getByRole('button', { name: 'Adicionar ao jantar' }).tap()
    const recentes = page.getByRole('list', { name: 'Alimentos recentes' })
    await expect(recentes).toContainText('150 g · 248 kcal')
    await recentes.getByRole('button', { name: /Peito de frango grelhado/ }).tap()
    await page.getByRole('button', { name: 'Adicionar', exact: true }).tap()

    await expect(page.getByRole('list', { name: 'Alimentos: Jantar' })).toContainText('150 g · 248 kcal · 46,5 g prot.')
    expect(comida).toHaveLength(2)
    expect(await semScrollHorizontal(page)).toBe(true)
  })
})
