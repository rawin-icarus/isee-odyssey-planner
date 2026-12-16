/** Stores the plan on the server and returns `<origin>/s/<code>`, or null if that fails for any reason. */
export async function createShortLink(encoded: string, origin: string, f: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await f('/api/share', { method: 'POST', body: JSON.stringify({ plan: encoded }), headers: { 'Content-Type': 'application/json' } })
    if (!res.ok) return null
    const { code } = (await res.json()) as { code?: unknown }
    return typeof code === 'string' && /^[0-9A-Za-z]{8,12}$/.test(code) ? `${origin}/s/${code}` : null
  } catch {
    return null
  }
}
