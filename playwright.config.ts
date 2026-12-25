import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4289'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  use: {
    baseURL,
    channel: process.env.CHROME_CHANNEL,
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4289 --strictPort',
    url: baseURL,
  },
})
