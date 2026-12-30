import { cpus } from 'node:os'
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: Math.max(1, Math.min(8, Math.floor(cpus().length / 2))),
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:5181',
    locale: 'es-PE',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'app',
      testIgnore: '**/*.caida.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Detiene la BD de pruebas: corre después de los demás.
      name: 'caida',
      testMatch: '**/*.caida.spec.ts',
      dependencies: ['app'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
