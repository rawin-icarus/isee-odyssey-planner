import { defineConfig, devices } from '@playwright/test'

// Safari's engine at iPhone size, against the built site (what players get). Run with `npm run test:safari`.
const PORT = 4174

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 15_000,
  reporter: 'list',
  use: { ...devices['iPhone 15'], baseURL: `http://localhost:${PORT}`, screenshot: 'only-on-failure' },
  webServer: {
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
  },
})
