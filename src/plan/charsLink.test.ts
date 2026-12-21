import LZString from 'lz-string'
import { fx } from '../test/fixtures'
import { charsLink, readChars } from './charsLink'

const owned = { kafka: 0, ff: 6, topaz: null }
const link = charsLink(owned, 'https://site.test/')
const pack = (v: unknown) => `#chars=${LZString.compressToEncodedURIComponent(JSON.stringify(v))}`

test('round trip keeps Eidolons, known and unknown', () => {
  expect(link).toMatch(/^https:\/\/site\.test\/#chars=/)
  expect(readChars(link, fx.catalog)).toEqual({ status: 'ok', owned, unknownIds: [] })
  expect(readChars(new URL(link).hash, fx.catalog)).toEqual({ status: 'ok', owned, unknownIds: [] })
})
test('reads a link a chat app percent-encoded or put in a sentence', () => {
  const [base, code] = link.split('#chars=')
  expect(readChars(`my box: ${base}#chars=${encodeURIComponent(code)} see you`, fx.catalog)).toMatchObject({ status: 'ok', owned })
})
test('other text is not a characters link', () => {
  for (const t of ['', '#plan=abc', '{"retcode":0}']) expect(readChars(t, fx.catalog)).toEqual({ status: 'none' })
})
test('broken, newer or empty links', () => {
  for (const t of ['#chars=', '#chars=zzz', '#chars=%', pack({ v: 2, o: { 0: 'kafka' } }), pack({ v: 1 }), pack({ v: 1, o: {} }), pack(null), link.slice(0, -8)])
    expect(readChars(t, fx.catalog)).toEqual({ status: 'broken' })
})
test('unknown characters are skipped and listed; all unknown is a newer link', () => {
  expect(readChars(charsLink({ kafka: 1, new1: 0 }, '/'), fx.catalog)).toEqual({ status: 'ok', owned: { kafka: 1 }, unknownIds: ['new1'] })
  expect(readChars(charsLink({ new1: 0 }, '/'), fx.catalog)).toEqual({ status: 'broken' })
})
