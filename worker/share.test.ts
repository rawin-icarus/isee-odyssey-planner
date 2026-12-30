// @vitest-environment node
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import LZString from 'lz-string'
import type { D1 } from './env'
import { d1Store, handleCreate, handleRedirect, shortCode, type LinkStore } from './share'

const DAY = 86_400_000
const YEAR = 365 * DAY
const ORIGIN = 'https://site.dev'
const plan = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 2, p: 'p1', d: '4', r: [], f: null, s: {}, rt: {}, n: {} }))

function memStore() {
  const rows = new Map<string, { payload: string; expiresAt: number; createdAt: number }>()
  const store: LinkStore = {
    get: async code => rows.get(code) ?? null,
    put: async (code, payload, expiresAt, createdAt) => {
      const old = rows.get(code)
      rows.set(code, { payload, expiresAt, createdAt: old?.createdAt ?? createdAt })
    },
    createdSince: async ms => [...rows.values()].filter(r => r.createdAt >= ms).length,
    purge: async now => { for (const [k, r] of rows) if (r.expiresAt <= now) rows.delete(k) },
  }
  return { store, rows }
}

const post = (body: unknown) => new Request(`${ORIGIN}/api/share`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

describe('handleCreate', () => {
  it('gives the same plan the same code, and copying again refreshes its year', async () => {
    const { store, rows } = memStore()
    const a = await (await handleCreate(post({ plan }), store, () => 1000, 100)).json()
    const b = await (await handleCreate(post({ plan }), store, () => 5000, 100)).json()
    expect(a).toEqual({ ok: true, code: expect.stringMatching(/^[0-9A-Za-z]{8}$/) })
    expect(b.code).toBe(a.code)
    expect(rows.get(a.code)!.expiresAt).toBe(5000 + YEAR)
  })

  it.each([
    ['junk', '{bad'],
    ['no plan', { x: 1 }],
    ['not a plan', { plan: 'hello' }],
    ['unknown version', { plan: LZString.compressToEncodedURIComponent(JSON.stringify({ v: 9, p: 'p1' })) }],
    ['too big', { plan: plan + 'A'.repeat(11_000) }],
  ])('refuses %s and stores nothing', async (_, body) => {
    const { store, rows } = memStore()
    const res = await handleCreate(post(body), store, () => 0, 100)
    expect(res.status).toBe(400)
    expect(rows.size).toBe(0)
  })

  it('stores a full plan with long notes in Chinese', async () => {
    let seed = 1
    const note = (n: number) => Array.from({ length: n }, () => String.fromCharCode(0x4e00 + (seed = (seed * 48271) % 2147483647) % 1200)).join('')
    const big = LZString.compressToEncodedURIComponent(JSON.stringify({
      v: 3, p: 'p1', d: '4', r: [], f: null, st: {}, rt: {}, tno: Array.from({ length: 6 }, () => note(200)),
      n: Object.fromEntries(Array.from({ length: 13 }, (_, s) => [s, note(60)])), o: { 0: Array.from({ length: 101 }, (_, i) => 1001 + i * 13).join('.') },
    }))
    expect(big.length).toBeGreaterThan(6 * 1024)
    const { store } = memStore()
    expect((await handleCreate(post({ plan: big }), store, () => 0, 100)).status).toBe(200)
  })

  it('is busy once the daily cap of new links is reached', async () => {
    const { store } = memStore()
    await store.put('x', 'y', YEAR, 0)
    const res = await handleCreate(post({ plan }), store, () => 1000, 1)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ ok: false, error: 'busy' })
  })

  it('uses a longer code when the short one belongs to another plan', async () => {
    const { store } = memStore()
    await store.put(await shortCode(plan), 'someone else', YEAR, 0)
    const { code } = await (await handleCreate(post({ plan }), store, () => 0, 100)).json()
    expect(code).toHaveLength(12)
  })
})

describe('handleRedirect', () => {
  it('sends a live code to the plan', async () => {
    const { store } = memStore()
    await store.put('abcd1234', plan, 10_000, 0)
    const res = await handleRedirect('abcd1234', store, () => 5000, ORIGIN)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe(`${ORIGIN}/#plan=${plan}`)
  })

  it.each([['expired', 20_000], ['unknown', 0]])('sends an %s code to the missing page', async (kind, now) => {
    const { store } = memStore()
    if (kind === 'expired') await store.put('abcd1234', plan, 10_000, 0)
    const res = await handleRedirect('abcd1234', store, () => now, ORIGIN)
    expect(res.headers.get('Location')).toBe(`${ORIGIN}/#plan-missing`)
  })
})

test('shortCode is 8 base62 characters and stable', async () => {
  expect(await shortCode(plan)).toMatch(/^[0-9A-Za-z]{8}$/)
  expect(await shortCode(plan)).toBe(await shortCode(plan))
  expect(await shortCode(plan, 12)).toHaveLength(12)
})

describe('d1Store.createdSince on the real table', () => {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync('migrations/0001_links.sql', 'utf8'))
  const db = { prepare: (sql: string) => ({ bind: (...args: SQLInputValue[]) => ({
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => sqlite.prepare(sql).run(...args),
  }) }) } as unknown as D1
  const store = d1Store(db)

  it('counts the new links since a time ', async () => {
    expect(await store.createdSince(0)).toBe(0)
    for (let i = 1; i <= 5; i++) await store.put(`code${i}`, 'x', i === 1 ? 50 : 1000, i * 10)
    expect(await store.createdSince(30)).toBe(3)
    await store.put('code5', 'x', 2000, 60) // copied again: not a new link
    expect(await store.createdSince(30)).toBe(3)
    expect(await store.createdSince(51)).toBe(0)
    await store.purge(50) // an expired link goes
    expect(await store.createdSince(0)).toBe(4)
  })
})
