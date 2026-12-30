// @vitest-environment node
import type { Env, KV } from './env'
import { feedbackStatus, handleFeedback, type Deps } from './feedback'

const URL_ = 'https://site.dev/api/feedback'
const DAY = '2026-12-16'

function memKV() {
  const data = new Map<string, string>()
  const ttl = new Map<string, number | undefined>()
  const kv: KV = {
    async get(k) { return data.get(k) ?? null },
    async put(k, v, o) { data.set(k, v); ttl.set(k, o?.expirationTtl) },
  }
  return { kv, data, ttl }
}

interface Setup { verify?: boolean; resendStatus?: number; env?: Partial<Env> }

function setup({ verify = true, resendStatus = 200, env = {} }: Setup = {}) {
  const store = memKV()
  const calls: { url: string; init?: RequestInit }[] = []
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init })
    if (url.includes('turnstile')) return Response.json({ success: verify })
    if (url.includes('resend')) return new Response('{}', { status: resendStatus })
    throw new Error(`unexpected fetch ${url}`)
  }) as unknown as typeof fetch
  const log = vi.fn()
  const deps: Deps = { fetch: fetchFn, now: () => new Date(`${DAY}T10:00:00Z`), id: () => 'abc', log }
  const fullEnv: Env = {
    FEEDBACK_KV: store.kv, FEEDBACK_ENABLED: 'true', FEEDBACK_DAILY_CAP: '20', FEEDBACK_TO: 'me@example.com',
    RESEND_API_KEY: 'rk', TURNSTILE_SECRET: 'ts', ASSETS: { fetch: async () => new Response('') }, SHARE_DB: {} as Env['SHARE_DB'], ...env,
  }
  const resendCalls = () => calls.filter(c => c.url.includes('resend'))
  const send = (body: unknown, raw?: string, headers: Record<string, string> = {}) => handleFeedback(
    new Request(URL_, { method: 'POST', body: raw ?? JSON.stringify(body), headers: { 'CF-Connecting-IP': '1.2.3.4', ...headers } }),
    fullEnv, deps)
  return { store, calls, resendCalls, log, send }
}

const good = { type: 'bug', message: 'Line one\nline two <script>', token: 'tok', website: '' }

async function json(res: Response) { return { status: res.status, body: await res.json() } }

describe('handleFeedback', () => {
  it('silently accepts honeypot submissions without doing anything', async () => {
    const s = setup()
    expect(await json(await s.send({ ...good, website: 'spam' }))).toEqual({ status: 200, body: { ok: true } })
    expect(s.calls).toHaveLength(0)
    expect(s.store.data.size).toBe(0)
  })

  it('rejects bad input', async () => {
    const s = setup()
    expect(await json(await s.send(null, '{not json'))).toEqual({ status: 400, body: { ok: false, error: 'invalid' } })
    expect((await s.send({ ...good, message: 'x'.repeat(2001) })).status).toBe(400)
    expect(await json(await s.send(null, 'x'.repeat(15 * 1024 + 1)))).toEqual({ status: 413, body: { ok: false, error: 'invalid' } })
  })

  it('is paused when not enabled or the cap is 0', async () => {
    expect(await json(await setup({ env: { FEEDBACK_ENABLED: undefined } }).send(good)))
      .toEqual({ status: 503, body: { ok: false, error: 'paused' } })
    expect((await setup({ env: { FEEDBACK_DAILY_CAP: '0' } }).send(good)).status).toBe(503)
  })

  it('refuses a failed spam check and never emails', async () => {
    const s = setup({ verify: false })
    expect(await json(await s.send(good))).toEqual({ status: 403, body: { ok: false, error: 'captcha' } })
    expect(s.resendCalls()).toHaveLength(0)
    const verify = s.calls[0]
    expect(verify.url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    const form = verify.init?.body as FormData
    expect(form.get('secret')).toBe('ts')
    expect(form.get('response')).toBe('tok')
    expect(form.get('remoteip')).toBe('1.2.3.4')
  })

  it('emails under the cap with a one-line subject and plain text body', async () => {
    const s = setup()
    expect(await json(await s.send(good))).toEqual({ status: 200, body: { ok: true } })
    const [call] = s.resendCalls()
    expect(call.url).toBe('https://api.resend.com/emails')
    expect((call.init!.headers as Record<string, string>).Authorization).toBe('Bearer rk')
    const mail = JSON.parse(String(call.init?.body))
    expect(mail.from).toBe('Isee Feedback <onboarding@resend.dev>')
    expect(mail.to).toEqual(['me@example.com'])
    expect(mail.subject).toBe('[Feedback] Bug: Line one line two <script>')
    expect(mail.text).toContain('Type: Bug')
    expect(mail.text).toContain('Discord: —')
    expect(mail.text).toContain('Plan: —')
    expect(mail.text).toContain('Line one\nline two <script>')
    expect(mail.text).not.toContain('tok')
    expect(s.store.data.get(`count:${DAY}`)).toBe('1')
    expect(s.store.ttl.get(`count:${DAY}`)).toBe(172800)
  })

  it('cuts long subjects to 60 characters of the message', async () => {
    const s = setup()
    await s.send({ ...good, type: 'idea', message: 'a'.repeat(100) })
    const mail = JSON.parse(String(s.resendCalls()[0].init?.body))
    expect(mail.subject).toBe(`[Feedback] Idea: ${'a'.repeat(60)}…`)
  })

  it('holds messages over the cap without emailing', async () => {
    const s = setup()
    s.store.data.set(`count:${DAY}`, '20')
    expect(await json(await s.send({ ...good, discord: 'kai#1' }))).toEqual({ status: 200, body: { ok: true } })
    expect(s.resendCalls()).toHaveLength(0)
    const held = JSON.parse(s.store.data.get(`held:${DAY}:abc`)!)
    expect(held).toMatchObject({ type: 'bug', message: good.message, discord: 'kai#1', planUrl: '', at: `${DAY}T10:00:00.000Z` })
    expect(held.token).toBeUndefined()
    expect(held.website).toBeUndefined()
    expect(s.store.ttl.get(`held:${DAY}:abc`)).toBe(2592000)
    expect(s.store.data.get(`heldcount:${DAY}`)).toBe('1')
  })

  it('holds the message when Resend fails', async () => {
    const s = setup({ resendStatus: 500 })
    expect((await s.send(good)).status).toBe(200)
    expect(s.store.data.has(`held:${DAY}:abc`)).toBe(true)
  })

  it('refuses when held messages hit the flood limit', async () => {
    const s = setup()
    s.store.data.set(`count:${DAY}`, '20')
    s.store.data.set(`heldcount:${DAY}`, '200')
    expect(await json(await s.send(good))).toEqual({ status: 429, body: { ok: false, error: 'busy' } })
    expect(s.store.data.has(`held:${DAY}:abc`)).toBe(false)
  })

  it('logs instead of sending in dry run', async () => {
    const s = setup({ env: { FEEDBACK_DRY_RUN: 'true', RESEND_API_KEY: undefined } })
    expect((await s.send(good)).status).toBe(200)
    expect(s.resendCalls()).toHaveLength(0)
    expect(s.log).toHaveBeenCalledWith(expect.stringContaining('[Feedback] Bug: Line one'))
  })
})

describe('plan links', () => {
  const plan = { ...good, planUrl: 'http://localhost:5173/#plan=abc' }
  const fromDevPage = { Origin: 'http://localhost:5173' }

  it('accepts the dev page address in dry run (the Vite proxy hides it)', async () => {
    const s = setup({ env: { FEEDBACK_DRY_RUN: 'true' } })
    expect((await s.send(plan, undefined, fromDevPage)).status).toBe(200)
  })

  it('only trusts the site address when live', async () => {
    const s = setup()
    expect((await s.send(plan, undefined, fromDevPage)).status).toBe(400)
    expect((await s.send({ ...good, planUrl: 'https://site.dev/#plan=abc' }, undefined, fromDevPage)).status).toBe(200)
  })
})

describe('feedbackStatus', () => {
  const env = (e: Partial<Env>) => ({ FEEDBACK_KV: memKV().kv, ASSETS: { fetch: async () => new Response('') }, ...e }) as Env
  it('reports whether feedback is open', async () => {
    expect(await feedbackStatus(env({})).json()).toEqual({ enabled: false })
    expect(await feedbackStatus(env({ FEEDBACK_ENABLED: 'true' })).json()).toEqual({ enabled: true })
    expect(await feedbackStatus(env({ FEEDBACK_ENABLED: 'true', FEEDBACK_DAILY_CAP: '0' })).json()).toEqual({ enabled: false })
  })
})
