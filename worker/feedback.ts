import { parsePayload, TYPE_LABEL, type FeedbackPayload } from '../src/feedback/payload'
import type { Env } from './env'

export interface Deps {
  fetch: typeof fetch
  now: () => Date
  id: () => string
  log: (s: string) => void
}

const BODY_MAX = 10 * 1024
const DEFAULT_CAP = 20
/** Past this many held messages in a day it's a flood: refuse, so the free KV write quota survives. */
const HELD_MAX = 200
const TWO_DAYS = 172800
const THIRTY_DAYS = 2592000
const FROM = 'Isee Feedback <onboarding@resend.dev>'
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const RESEND = 'https://api.resend.com/emails'

type ErrorCode = 'invalid' | 'captcha' | 'busy' | 'paused'
const ok = () => Response.json({ ok: true })
const fail = (status: number, error: ErrorCode) => Response.json({ ok: false, error }, { status })

/** A daily cap from the settings, or the default when it is missing or not a number. */
export function capOf(setting: string | undefined, fallback: number): number {
  const n = Number.parseInt(setting ?? '', 10)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}
const dailyCap = (env: Env) => capOf(env.FEEDBACK_DAILY_CAP, DEFAULT_CAP)

const isEnabled = (env: Env) => env.FEEDBACK_ENABLED === 'true' && dailyCap(env) > 0

export function feedbackStatus(env: Env): Response {
  return Response.json({ enabled: isEnabled(env) })
}

type Fields = Omit<FeedbackPayload, 'token' | 'website'>

function subjectOf(f: Fields): string {
  const oneLine = f.message.replace(/\s+/g, ' ').trim()
  const cut = oneLine.length > 60 ? `${oneLine.slice(0, 60)}…` : oneLine
  return `[Feedback] ${TYPE_LABEL[f.type]}: ${cut}`
}

function textOf(f: Fields): string {
  return [`Type: ${TYPE_LABEL[f.type]}`, `Discord: ${f.discord || '—'}`, `Plan: ${f.planUrl || '—'}`, '', f.message].join('\n')
}

async function verifyTurnstile(token: string, request: Request, env: Env, deps: Deps): Promise<boolean> {
  const form = new FormData()
  form.append('secret', env.TURNSTILE_SECRET ?? '')
  form.append('response', token)
  const ip = request.headers.get('CF-Connecting-IP')
  if (ip) form.append('remoteip', ip)
  try {
    const res = await deps.fetch(SITEVERIFY, { method: 'POST', body: form })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}

/** True when the email went out (or was logged in dry run). */
async function sendEmail(f: Fields, env: Env, deps: Deps): Promise<boolean> {
  const subject = subjectOf(f)
  const text = textOf(f)
  if (env.FEEDBACK_DRY_RUN === 'true') {
    deps.log(`[dry run] ${subject}\n${text}`)
    return true
  }
  if (!env.RESEND_API_KEY || !env.FEEDBACK_TO) return false
  try {
    const res = await deps.fetch(RESEND, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [env.FEEDBACK_TO], subject, text }),
    })
    return res.ok
  } catch {
    return false
  }
}

async function readCount(env: Env, key: string): Promise<number> {
  return Number.parseInt((await env.FEEDBACK_KV.get(key)) ?? '0', 10) || 0
}

export async function handleFeedback(request: Request, env: Env, deps: Deps): Promise<Response> {
  const raw = await request.text()
  if (raw.length > BODY_MAX) return fail(413, 'invalid')
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { return fail(400, 'invalid') }
  // Plan links must point at this site. In local dev the Vite proxy hides the page's address, so trust Origin there only.
  const siteOrigin = env.FEEDBACK_DRY_RUN === 'true'
    ? request.headers.get('Origin') ?? new URL(request.url).origin
    : new URL(request.url).origin
  const payload = parsePayload(parsed, siteOrigin)
  if (!payload) return fail(400, 'invalid')
  if (payload.website !== '') return ok()
  if (!isEnabled(env)) return fail(503, 'paused')
  if (!(await verifyTurnstile(payload.token, request, env, deps))) return fail(403, 'captcha')

  const { token: _token, website: _website, ...fields } = payload
  const now = deps.now()
  const day = now.toISOString().slice(0, 10)
  const countKey = `count:${day}`
  const count = await readCount(env, countKey)

  if (count < dailyCap(env)) {
    await env.FEEDBACK_KV.put(countKey, String(count + 1), { expirationTtl: TWO_DAYS })
    if (await sendEmail(fields, env, deps)) return ok()
  }

  const heldKey = `heldcount:${day}`
  const held = await readCount(env, heldKey)
  if (held >= HELD_MAX) return fail(429, 'busy')
  await env.FEEDBACK_KV.put(`held:${day}:${deps.id()}`, JSON.stringify({ ...fields, at: now.toISOString() }), { expirationTtl: THIRTY_DAYS })
  await env.FEEDBACK_KV.put(heldKey, String(held + 1), { expirationTtl: TWO_DAYS })
  return ok()
}
