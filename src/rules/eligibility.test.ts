import { fx } from '../test/fixtures'
import { eligibility } from './eligibility'

test('banned element', () => {
  expect(eligibility('danheng', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'Imaginary is banned' })
})
test('banned path', () => {
  expect(eligibility('topaz', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'The Hunt is banned' })
})
test('fairwind ignores ban', () => {
  expect(eligibility('sw999', fx.period, fx.catalog).ok).toBe(true)
})
test('trial is always eligible', () => {
  const period = { ...fx.period, bannedPaths: ['Harmony' as const] }
  expect(eligibility('robin', period, fx.catalog).ok).toBe(true)
})
test('allowed character', () => {
  expect(eligibility('kafka', fx.period, fx.catalog)).toEqual({ ok: true })
})
test('unknown id', () => {
  expect(eligibility('nope', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'Unknown character' })
})
