// @vitest-environment node
import type { Env } from './env'
import worker from './index'

function env(): Env & { ASSETS: { fetch: ReturnType<typeof vi.fn> } } {
  return {
    FEEDBACK_KV: { get: async () => null, put: async () => {} },
    FEEDBACK_ENABLED: 'true',
    SHARE_DB: { prepare: () => { const st = { bind: () => st, first: async () => null, run: async () => ({}) }; return st } },
    ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
  }
}

describe('worker entry', () => {
  it('reports feedback status on GET', async () => {
    const res = await worker.fetch(new Request('https://site.dev/api/feedback'), env())
    expect(await res.json()).toEqual({ enabled: true })
  })

  it('rejects other methods', async () => {
    const res = await worker.fetch(new Request('https://site.dev/api/feedback', { method: 'PUT' }), env())
    expect(res.status).toBe(405)
  })

  it('returns 404 for unknown api routes', async () => {
    const res = await worker.fetch(new Request('https://site.dev/api/nope'), env())
    expect(res.status).toBe(404)
  })

  it('hands everything else to the static assets', async () => {
    const e = env()
    const req = new Request('https://site.dev/')
    const res = await worker.fetch(req, e)
    expect(e.ASSETS.fetch).toHaveBeenCalledWith(req)
    expect(await res.text()).toBe('asset')
  })

  it('sends an unknown short link to the missing page', async () => {
    const res = await worker.fetch(new Request('https://site.dev/s/abcd1234'), env())
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://site.dev/#plan-missing')
  })

  it('only accepts POST for short links', async () => {
    const res = await worker.fetch(new Request('https://site.dev/api/share'), env())
    expect(res.status).toBe(405)
  })

  it('posts feedback to the handler', async () => {
    const res = await worker.fetch(new Request('https://site.dev/api/feedback', { method: 'POST', body: '{bad' }), env())
    expect(res.status).toBe(400)
  })
})
