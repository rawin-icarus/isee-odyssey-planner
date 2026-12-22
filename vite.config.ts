/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // /api is the feedback Worker: run `npm run dev:api` alongside `npm run dev`.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    // .claude/worktrees holds other checkouts of this repo. e2e is Playwright (npm run test:safari).
    exclude: ['**/node_modules/**', '.claude/**', 'e2e/**'],
  },
})
