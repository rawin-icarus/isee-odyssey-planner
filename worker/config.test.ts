// @vitest-environment node
import { readFileSync } from 'node:fs'

// Vars declared in wrangler.jsonc overwrite dashboard values on every deploy.
test('feedback settings are left to the dashboard', () => {
  const text = readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')
  const config = JSON.parse(text)
  expect(config.keep_vars).toBe(true)
  expect(Object.keys(config.vars ?? {}).filter(k => k.startsWith('FEEDBACK_'))).toEqual([])
})
