// Pruebas de interfaz en navegador real (npm run test:ui). No forman parte de npm test ni de npm start.
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: './tests/ui',
  testMatch: '*.spec.js',
  forbidOnly: true,
  // Un solo servidor y una sola base SQLite: sin paralelismo.
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'es-CO', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node tests/ui/helpers/server.js',
    url: `http://localhost:${PORT}/api/categories`,
    env: { PORT: String(PORT), DB_PATH: 'data/e2e.db' },
    reuseExistingServer: false,
  },
});
