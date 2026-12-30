// Short share links: POST /api/share stores a plan, GET /s/<code> sends the visitor to it.
import { unpack } from '../src/plan/share'
import type { D1 } from './env'

export interface LinkStore {
  get(code: string): Promise<{ payload: string; expiresAt: number } | null>
  /** Insert, or refresh payload + expiry of an existing code (created_at is kept). */
  put(code: string, payload: string, expiresAt: number, createdAt: number): Promise<void>
  createdSince(ms: number): Promise<number>
  purge(now: number): Promise<void>
}

const BODY_MAX = 10 * 1024
const LIFE_MS = 365 * 86_400_000
export const DEFAULT_SHARE_CAP = 20_000
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

export async function shortCode(payload: string, length = 8): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)))
  let n = hash.reduce((acc, b) => (acc << 8n) | BigInt(b), 0n)
  let out = ''
  for (let i = 0; i < length; i++) { out += B62[Number(n % 62n)]; n /= 62n }
  return out
}

const fail = (status: number, error: 'invalid' | 'busy') => Response.json({ ok: false, error }, { status })

export async function handleCreate(request: Request, store: LinkStore, now: () => number, cap: number): Promise<Response> {
  const raw = await request.text()
  if (raw.length > BODY_MAX) return fail(400, 'invalid')
  let plan: unknown
  try { plan = JSON.parse(raw)?.plan } catch { return fail(400, 'invalid') }
  if (typeof plan !== 'string' || !unpack(plan)) return fail(400, 'invalid')

  let code = await shortCode(plan)
  let existing = await store.get(code)
  if (existing && existing.payload !== plan) {
    code = await shortCode(plan, 12)
    existing = await store.get(code)
  }
  const t = now()
  if (!existing && (await store.createdSince(t - 86_400_000)) >= cap) return fail(503, 'busy')
  await store.put(code, plan, t + LIFE_MS, t)
  return Response.json({ ok: true, code })
}

export async function handleRedirect(code: string, store: LinkStore, now: () => number, origin: string): Promise<Response> {
  const row = await store.get(code)
  const target = row && row.expiresAt > now() ? `/#plan=${row.payload}` : '/#plan-missing'
  return Response.redirect(`${origin}${target}`, 302)
}

export function d1Store(db: D1): LinkStore {
  return {
    get: async code => {
      const r = await db.prepare('SELECT payload, expires_at FROM links WHERE code = ?').bind(code).first<{ payload: string; expires_at: number }>()
      return r ? { payload: r.payload, expiresAt: r.expires_at } : null
    },
    put: async (code, payload, expiresAt, createdAt) => {
      await db.prepare(
        'INSERT INTO links (code, payload, created_at, expires_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(code) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at',
      ).bind(code, payload, createdAt, expiresAt).run()
    },
    createdSince: async ms => {
      // Rows are numbered as they are added, so newest - first + 1 is the count for 2 rows read, not one per link.
      const r = await db.prepare('SELECT (SELECT MAX(rowid) FROM links) - ' +
        '(SELECT rowid FROM links WHERE created_at >= ? ORDER BY created_at, rowid LIMIT 1) + 1 AS n').bind(ms).first<{ n: number | null }>()
      return r?.n ?? 0
    },
    purge: async now => { await db.prepare('DELETE FROM links WHERE expires_at <= ?').bind(now).run() },
  }
}
