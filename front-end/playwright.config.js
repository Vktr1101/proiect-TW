import { defineConfig, devices } from '@playwright/test'
import { API_PORT, API_URL, JWT_SECRET, SITE_PORT, SITE_URL } from './e2e/config.js'

export default defineConfig({
  testDir: './e2e',
  // Toate testele folosesc aceeasi baza, deci ruleaza pe rand
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: SITE_URL,
    // La un test picat ramane o inregistrare: npx playwright show-trace <fisier>
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Valorile de aici le inlocuiesc pe cele din back-end/.env; de acolo raman datele pentru MySQL
      command: 'node ../front-end/e2e/startBackend.js',
      cwd: '../back-end',
      url: `${API_URL}/auth/me`,
      env: {
        DB_NAME: 'tw_db_test',
        PORT: String(API_PORT),
        ORIGIN_SITE: SITE_URL,
        JWT_SECRET,
        SESSION_SECRET: JWT_SECRET,
        NODE_ENV: 'test',
        API_RATE_LIMIT: '100000',
        LOGIN_RATE_LIMIT: '100000',
      },
    },
    {
      // Testam varianta construita, intr-un folder separat de dist
      command: `npx vite build --outDir e2e/.site && npx vite preview --outDir e2e/.site --port ${SITE_PORT} --strictPort`,
      url: SITE_URL,
      env: { VITE_API_URL: API_URL },
    },
  ],
})
