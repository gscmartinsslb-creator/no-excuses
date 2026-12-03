import { defineConfig, devices } from '@playwright/test'

const emCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: emCI,
  retries: emCI ? 1 : 0,
  reporter: emCI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // O service worker esconde pedidos do mecanismo de simulação dos testes: só o teste da PWA o ativa.
    serviceWorkers: 'block',
    // A página de apresentação só aparece à 1.ª vez: nos testes já foi vista (os testes dela limpam isto).
    storageState: {
      cookies: [],
      origins: [
        { origin: 'http://localhost:4173', localStorage: [{ name: 'no-excuses:apresentacao', value: '1' }] },
      ],
    },
  },
  projects: [
    {
      // Simula um Android (Pixel 7). Localmente usa o Edge já instalado; no GitHub usa o Chromium.
      name: 'android',
      use: { ...devices['Pixel 7'], channel: emCI ? undefined : 'msedge' },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !emCI,
    timeout: 120_000,
  },
})
