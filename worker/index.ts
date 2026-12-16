// The site is static files. Only /api/* and /s/* run this script first (see wrangler.jsonc).
import type { Env } from './env'
import { feedbackStatus, handleFeedback } from './feedback'
import { d1Store, DEFAULT_SHARE_CAP, handleCreate, handleRedirect } from './share'

function shareCap(env: Env): number {
  const n = Number.parseInt(env.SHARE_DAILY_CAP ?? '', 10)
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_SHARE_CAP
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, origin } = new URL(request.url)
    if (pathname === '/api/share') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } })
      return handleCreate(request, d1Store(env.SHARE_DB), Date.now, shareCap(env))
    }
    const short = /^\/s\/([0-9A-Za-z]{8,12})\/?$/.exec(pathname)
    if (short) return handleRedirect(short[1], d1Store(env.SHARE_DB), Date.now, origin)
    if (pathname === '/api/feedback') {
      if (request.method === 'POST') {
        return handleFeedback(request, env, {
          fetch: (input, init) => fetch(input, init),
          now: () => new Date(),
          id: () => crypto.randomUUID(),
          log: s => console.log(s),
        })
      }
      if (request.method === 'GET') return feedbackStatus(env)
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } })
    }
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 })
    return env.ASSETS.fetch(request)
  },

  /** Daily cron: delete short links past their year. */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await d1Store(env.SHARE_DB).purge(Date.now())
  },
}
