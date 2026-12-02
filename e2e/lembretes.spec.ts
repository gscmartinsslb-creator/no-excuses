import { expect, test, type Page } from '@playwright/test'
import { entrarComoUtilizador } from './ajudas'

/** Um browser com notificações "de mentira": a permissão e a subscrição são simuladas (o envio real só se vê no telemóvel). */
async function simularNotificacoes(page: Page, opcoes: { permissao?: 'default' | 'denied' | 'granted' } = {}) {
  await page.addInitScript((permissaoInicial) => {
    const w = window as unknown as Record<string, unknown>
    // Como num telemóvel verdadeiro, a subscrição e a permissão sobrevivem a recarregar a página.
    let sub: unknown = null
    const fazerSub = () => ({
      endpoint: 'https://push.exemplo.test/e2e-' + 'x'.repeat(30),
      toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'p'.repeat(30), auth: 'a'.repeat(12) } } },
      unsubscribe: async () => { sub = null; sessionStorage.removeItem('__sub'); return true },
    })
    if (sessionStorage.getItem('__sub')) sub = fazerSub()
    const notificacao = {
      permission: sessionStorage.getItem('__perm') ?? permissaoInicial,
      requestPermission: async () => { notificacao.permission = permissaoInicial === 'denied' ? 'denied' : 'granted'; sessionStorage.setItem('__perm', notificacao.permission); return notificacao.permission },
    }
    Object.defineProperty(window, 'Notification', { configurable: true, value: notificacao })
    Object.defineProperty(window, 'PushManager', { configurable: true, value: class {} })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        ready: Promise.resolve({
          pushManager: {
            getSubscription: async () => sub,
            subscribe: async (o: { applicationServerKey?: Uint8Array }) => { w.__bytesDaChave = o.applicationServerKey?.length; sub = fazerSub(); sessionStorage.setItem('__sub', '1'); return sub },
          },
        }),
        register: async () => ({}),
        getRegistration: async () => ({}),
        addEventListener: () => {},
      },
    })
  }, opcoes.permissao ?? 'default')
}

test.describe('lembretes por notificação', () => {
  test('ativar: pede permissão, subscreve com a chave do servidor e guarda o telemóvel e as definições', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()

    await expect(page.getByText('Lembretes ativados neste telemóvel.')).toBeVisible()
    expect(dados.chamadasDaFuncao).toContain('chave')
    expect(dados.subscricoes).toHaveLength(1)
    expect(dados.lembretesAtuais()).toEqual({ treino: true, emRisco: true, minutos: 1050 })
    expect(await page.evaluate(() => (window as unknown as Record<string, number>).__bytesDaChave)).toBe(65) // a chave chegou como bytes

    await expect(page.getByLabel(/Hora do lembrete/)).toHaveValue('17:30')
  })

  test('mudar a hora e guardar; continua guardado depois de recarregar', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await expect(page.getByLabel(/Hora do lembrete/)).toBeVisible()

    await page.getByLabel(/Hora do lembrete/).fill('19:15')
    await page.getByLabel(/Meta da semana em risco/).uncheck()
    await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
    await expect(page.getByText('Definições guardadas.')).toBeVisible()
    expect(dados.lembretesAtuais()).toEqual({ treino: true, emRisco: false, minutos: 19 * 60 + 15 })

    await page.reload()
    await expect(page.getByLabel(/Hora do lembrete/)).toHaveValue('19:15')
    await expect(page.getByLabel(/Meta da semana em risco/)).not.toBeChecked()
  })

  test('ligar o lembrete de deitar, escolher a hora e manter depois de recarregar', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await expect(page.getByLabel(/Hora do lembrete/)).toBeVisible()
    await expect(page.getByLabel(/Hora de deitar/)).toHaveCount(0)

    await page.getByLabel(/Hora de ir dormir/).check()
    await page.getByLabel(/Hora de deitar/).fill('22:45')
    await page.getByRole('button', { name: 'Guardar', exact: true }).tap()
    await expect(page.getByText('Definições guardadas.')).toBeVisible()
    expect(dados.deitarAtual()).toEqual({ ativo: true, minutos: 22 * 60 + 45 })

    await page.reload()
    await expect(page.getByLabel(/Hora de ir dormir/)).toBeChecked()
    await expect(page.getByLabel(/Hora de deitar/)).toHaveValue('22:45')
  })

  test('"Enviar teste" pede o teste ao servidor', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await page.getByRole('button', { name: 'Enviar teste' }).tap()
    await expect(page.getByText(/Enviámos uma notificação de teste/)).toBeVisible()
    expect(dados.chamadasDaFuncao).toContain('teste')
  })

  test('desligar esquece o telemóvel no servidor', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await expect(page.getByRole('button', { name: 'Desligar neste telemóvel' })).toBeVisible()
    await page.getByRole('button', { name: 'Desligar neste telemóvel' }).tap()
    await expect(page.getByRole('button', { name: 'Ativar lembretes' })).toBeVisible()
    expect(dados.subscricoes).toHaveLength(0)
  })

  test('terminar a sessão esquece o telemóvel antes de sair', async ({ page }) => {
    await simularNotificacoes(page)
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await expect(page.getByRole('button', { name: 'Desligar neste telemóvel' })).toBeVisible()
    await page.getByRole('button', { name: 'Terminar sessão' }).tap()
    await expect.poll(() => dados.subscricoes.length).toBe(0)
  })

  test('se a pessoa recusar a permissão, explica e não guarda nada', async ({ page }) => {
    await simularNotificacoes(page, { permissao: 'denied' })
    const dados = await entrarComoUtilizador(page)
    await page.goto('/#/conquistas')
    await expect(page.getByText(/notificações estão bloqueadas/)).toBeVisible()
    expect(dados.subscricoes).toHaveLength(0)
  })

  test('cabe no ecrã do telemóvel', async ({ page }) => {
    await simularNotificacoes(page)
    await entrarComoUtilizador(page, { lembretes: { treino: true, emRisco: true, minutos: 1050 } })
    await page.goto('/#/conquistas')
    await page.getByRole('button', { name: 'Ativar lembretes' }).tap()
    await expect(page.getByLabel(/Hora do lembrete/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
})