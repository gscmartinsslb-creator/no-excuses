import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { entrarComoUtilizador, simularServidorAuth } from './ajudas'

/** SHA-1 de "segredo123" sem os 5 primeiros caracteres (07980): é o que o Have I Been Pwned devolve numa fuga. */
const SUFIXO_SEGREDO123 = '1BE13F5D5B7DDB5AE39CC93D596DD4EEF68'

test.describe('sem sessão', () => {
  test.beforeEach(async ({ page }) => {
    await simularServidorAuth(page)
  })

  test('mostra o ecrã de entrada e nenhuma parte da app', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toHaveCount(0)
  })

  test('as páginas internas não se abrem escrevendo o endereço', async ({ page }) => {
    for (const rota of ['/#/treino', '/#/conquistas', '/#/motivacao']) {
      await page.goto(rota)
      await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0)
    }
  })

  test('não faz nenhum pedido ao servidor se os campos estiverem vazios', async ({ page }) => {
    let pedidos = 0
    await page.route('**/auth/v1/token*', (rota) => {
      pedidos += 1
      return rota.fulfill({ status: 200, json: {} })
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Entrar na conta' }).tap()
    await expect(page.getByText('Escreve o teu email.')).toBeVisible()
    await expect(page.getByText('Escreve a tua palavra-passe.')).toBeVisible()
    expect(pedidos).toBe(0)
  })

  test('mostra uma mensagem clara quando a palavra-passe está errada', async ({ page }) => {
    await page.route('**/auth/v1/token*', (rota) =>
      rota.fulfill({
        status: 400,
        json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' },
      }),
    )
    await page.goto('/')
    await page.getByLabel('Email').fill('ana@exemplo.pt')
    await page.getByLabel('Palavra-passe').fill('errada123')
    await page.getByRole('button', { name: 'Entrar na conta' }).tap()
    await expect(page.getByRole('alert')).toHaveText('Email ou palavra-passe incorretos.')
  })

  test('criar conta mostra os campos extra e valida antes de enviar', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await expect(page.getByLabel('Código de convite')).toBeVisible()
    await page.getByRole('button', { name: 'Criar a minha conta' }).tap()
    await expect(page.getByText('Escreve o teu nome.')).toBeVisible()
    await expect(page.getByText('Escreve o código de convite.')).toBeVisible()
  })

  test('uma palavra-passe que já apareceu numa fuga de dados é recusada (só vão 5 caracteres do resumo)', async ({ page }) => {
    const pedidos: string[] = []
    await page.route('https://api.pwnedpasswords.com/**', (rota) => {
      pedidos.push(rota.request().url())
      // O resumo SHA-1 de "segredo123" acaba com este sufixo (gerado de propósito para o teste não depender da internet).
      return rota.fulfill({ status: 200, body: `${SUFIXO_SEGREDO123}:12345\r\n` })
    })
    await page.route('**/auth/v1/signup*', (rota) => rota.fulfill({ status: 500, json: { message: 'não devia chegar aqui' } }))
    await page.goto('/')
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await page.getByLabel('Nome').fill('Ana')
    await page.getByLabel('Email').fill('ana@exemplo.pt')
    await page.getByLabel('Palavra-passe').fill('segredo123')
    await page.getByLabel('Código de convite').fill('abc12345')
    await page.getByRole('button', { name: 'Criar a minha conta' }).tap()
    await expect(page.getByText(/já apareceu em fugas de dados/)).toBeVisible()
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]).toMatch(/\/range\/[0-9A-F]{5}$/)
  })

  test('um convite recusado pelo servidor mostra uma mensagem em português', async ({ page }) => {
    await page.route('https://api.pwnedpasswords.com/**', (rota) => rota.fulfill({ status: 200, body: '' }))
    await page.route('**/auth/v1/signup*', (rota) =>
      rota.fulfill({
        // Resposta real do servidor, confirmada com um pedido verdadeiro.
        status: 500,
        json: { code: 'P0001', message: 'Convite inválido ou expirado' },
      }),
    )
    await page.goto('/')
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await page.getByLabel('Nome').fill('Ana')
    await page.getByLabel('Email').fill('ana@exemplo.pt')
    await page.getByLabel('Palavra-passe').fill('segredo123')
    await page.getByLabel('Código de convite').fill('errado123')
    await page.getByRole('button', { name: 'Criar a minha conta' }).tap()
    await expect(page.getByRole('alert')).toContainText('Convite inválido')
  })

  test('depois de criar a conta dá para reenviar o email de confirmação (e passa a acessibilidade)', async ({ page }) => {
    const reenvios: unknown[] = []
    await page.route('https://api.pwnedpasswords.com/**', (rota) => rota.fulfill({ status: 200, body: '' }))
    await page.route('**/auth/v1/signup*', (rota) =>
      rota.fulfill({ status: 200, json: { id: 'u1', email: 'ana@exemplo.pt', confirmation_sent_at: new Date().toISOString() } }),
    )
    await page.route('**/auth/v1/resend*', (rota) => {
      reenvios.push(rota.request().postDataJSON())
      return rota.fulfill({ status: 200, json: {} })
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Criar conta', pressed: false }).tap()
    await page.getByLabel('Nome').fill('Ana')
    await page.getByLabel('Email').fill('ana@exemplo.pt')
    await page.getByLabel('Palavra-passe').fill('segredo123')
    await page.getByLabel('Código de convite').fill('abc12345')
    await page.getByRole('button', { name: 'Criar a minha conta' }).tap()

    await expect(page.getByRole('heading', { level: 1, name: 'Verifica o teu email' })).toBeVisible()
    await expect(page.getByText(/Procura em Spam e em Promoções/)).toBeVisible()
    await page.getByRole('button', { name: 'Reenviar o email de confirmação' }).tap()
    await expect(page.getByText(/Enviámos outra vez o email para ana@exemplo\.pt/)).toBeVisible()
    await expect(page.getByRole('button', { name: /daqui a 1 minuto/ })).toBeDisabled()
    expect(reenvios).toEqual([expect.objectContaining({ type: 'signup', email: 'ana@exemplo.pt' })])

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axe.violations).toEqual([])
  })

  test('entrar sem ter confirmado o email oferece reenviá-lo', async ({ page }) => {
    let reenvios = 0
    await page.route('**/auth/v1/token*', (rota) =>
      rota.fulfill({ status: 400, json: { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' } }),
    )
    await page.route('**/auth/v1/resend*', (rota) => {
      reenvios += 1
      return rota.fulfill({ status: 200, json: {} })
    })
    await page.goto('/')
    await page.getByLabel('Email').fill('ana@exemplo.pt')
    await page.getByLabel('Palavra-passe').fill('segredo123')
    await page.getByRole('button', { name: 'Entrar na conta' }).tap()
    await expect(page.getByRole('alert')).toContainText('Ainda não confirmaste o email')
    await page.getByRole('button', { name: 'Reenviar o email de confirmação' }).tap()
    await expect(page.getByRole('status')).toContainText('Enviámos outra vez o email')
    expect(reenvios).toBe(1)
  })

  test('recuperar palavra-passe dá sempre a mesma resposta', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Esqueci-me da palavra-passe' }).tap()
    await page.getByLabel('Email').fill('alguem@exemplo.pt')
    await page.getByRole('button', { name: 'Enviar link' }).tap()
    await expect(page.getByRole('status')).toContainText('Se existir uma conta')
  })

  test('o ecrã de entrada cabe no telemóvel sem scroll lateral', async ({ page }) => {
    await page.goto('/')
    const transborda = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(transborda).toBe(false)
  })

  test('o tipo de campo certo para o Android sugerir email e guardar a palavra-passe', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByLabel('Email')).toHaveAttribute('type', 'email')
    await expect(page.getByLabel('Email')).toHaveAttribute('autocomplete', 'email')
    await expect(page.getByLabel('Palavra-passe')).toHaveAttribute('type', 'password')
    await expect(page.getByLabel('Palavra-passe')).toHaveAttribute('autocomplete', 'current-password')
  })
})

test.describe('com sessão', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComoUtilizador(page)
  })

  test('entra directamente na app e mantém a sessão ao recarregar', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Fui ao ginásio' })).toBeVisible()
  })

  test('terminar sessão volta ao ecrã de entrada e não deixa voltar atrás', async ({ page }) => {
    await page.goto('/#/definicoes')
    await expect(page.getByText('Sessão iniciada como Teste.')).toBeVisible()
    const saida = page.waitForRequest('**/auth/v1/logout*')
    await page.getByRole('button', { name: 'Terminar sessão' }).tap()
    // Só este aparelho: sair aqui não pode tirar a sessão do telemóvel (antes saía em todos).
    expect(new URL((await saida).url()).searchParams.get('scope')).toBe('local')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()

    await page.goto('/#/treino')
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Entra na tua conta' })).toBeVisible()
  })
})
