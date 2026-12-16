import type { FeedbackPayload } from './payload'

export type SendResult = 'ok' | 'invalid' | 'captcha' | 'busy' | 'paused' | 'network'

const BY_STATUS: Record<number, SendResult> = { 200: 'ok', 400: 'invalid', 413: 'invalid', 403: 'captcha', 429: 'busy', 503: 'paused' }

export async function sendFeedback(body: FeedbackPayload, f: typeof fetch = fetch): Promise<SendResult> {
  try {
    const res = await f('/api/feedback', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
    return BY_STATUS[res.status] ?? 'network'
  } catch {
    return 'network'
  }
}

/** Whether the form is open. If the check itself fails, show the form anyway. */
export async function feedbackEnabled(f: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await f('/api/feedback')
    if (!res.ok) return true
    const data = (await res.json()) as { enabled?: unknown }
    return data.enabled !== false
  } catch {
    return true
  }
}
