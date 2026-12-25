import { defineConfig } from '@playwright/test'

/** Uses installed Chrome and a server without a key. Gemini replies are mocked in the tests. */
export default defineConfig({
  testDir: 'tests/e2e', timeout: 45_000, workers: 3, reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3101', channel: 'chrome', viewport: { width: 390, height: 844 }, hasTouch: true },
  webServer: { command: 'npx next start -H 127.0.0.1 -p 3101', url: 'http://127.0.0.1:3101', env: { GEMINI_API_KEY: ' ' }, reuseExistingServer: false },
})
