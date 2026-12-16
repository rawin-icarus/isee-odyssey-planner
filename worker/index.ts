// The site is static files. Only /api/* runs this script first (see wrangler.jsonc).
import type { Env } from './env'
import { feedbackStatus, handleFeedback } from './feedback'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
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
}
