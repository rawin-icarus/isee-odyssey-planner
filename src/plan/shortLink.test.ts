import { createShortLink } from './shortLink'

test('posts the encoded plan and returns the short link', async () => {
  const f = vi.fn(async () => Response.json({ ok: true, code: 'abcd1234' })) as unknown as typeof fetch
  expect(await createShortLink('ENC', 'https://site.dev', f)).toBe('https://site.dev/s/abcd1234')
  expect(f).toHaveBeenCalledWith('/api/share', expect.objectContaining({ method: 'POST', body: JSON.stringify({ plan: 'ENC' }) }))
})
test('any failure gives null', async () => {
  expect(await createShortLink('ENC', 'https://site.dev', (async () => new Response('', { status: 503 })) as unknown as typeof fetch)).toBeNull()
  expect(await createShortLink('ENC', 'https://site.dev', (async () => { throw new Error('offline') }) as unknown as typeof fetch)).toBeNull()
  expect(await createShortLink('ENC', 'https://site.dev', (async () => Response.json({ ok: true, code: '../x' })) as unknown as typeof fetch)).toBeNull()
})
