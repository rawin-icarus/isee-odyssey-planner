import { feedbackEnabled, sendFeedback } from './send'

const body = { type: 'bug' as const, message: 'hi', discord: '', planUrl: '', token: 't', website: '' }
const respond = (status: number, json: unknown = {}) => vi.fn(async () => Response.json(json, { status })) as unknown as typeof fetch

describe('sendFeedback', () => {
  it.each([
    [200, 'ok'], [403, 'captcha'], [429, 'busy'], [503, 'paused'], [400, 'invalid'], [413, 'invalid'], [500, 'network'],
  ])('maps %i to %s', async (status, result) => {
    expect(await sendFeedback(body, respond(status))).toBe(result)
  })

  it('posts JSON to /api/feedback', async () => {
    const f = respond(200)
    await sendFeedback(body, f)
    expect(f).toHaveBeenCalledWith('/api/feedback', expect.objectContaining({
      method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
    }))
  })

  it('reports network failures', async () => {
    const f = vi.fn(async () => { throw new TypeError('offline') }) as unknown as typeof fetch
    expect(await sendFeedback(body, f)).toBe('network')
  })
})

describe('feedbackEnabled', () => {
  it('reads the status', async () => {
    expect(await feedbackEnabled(respond(200, { enabled: false }))).toBe(false)
    expect(await feedbackEnabled(respond(200, { enabled: true }))).toBe(true)
  })

  it('assumes open when the check fails, so the form still shows', async () => {
    const f = vi.fn(async () => { throw new TypeError('offline') }) as unknown as typeof fetch
    expect(await feedbackEnabled(f)).toBe(true)
    expect(await feedbackEnabled(respond(404, 'nope'))).toBe(true)
  })
})
