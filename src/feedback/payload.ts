/** Feedback form fields, checked the same way in the browser and in the Worker. */
export type FeedbackType = 'bug' | 'idea' | 'other'

export interface FeedbackPayload {
  type: FeedbackType
  message: string
  discord: string
  planUrl: string
  token: string
  /** Honeypot: hidden from people, so only bots fill it in. */
  website: string
}

export const MESSAGE_MAX = 2000
export const DISCORD_MAX = 64
export const PLAN_URL_MAX = 10_000

export const TYPE_LABEL: Record<FeedbackType, string> = { bug: 'Bug', idea: 'Idea', other: 'Other' }

const isType = (v: unknown): v is FeedbackType => typeof v === 'string' && Object.hasOwn(TYPE_LABEL, v)

/** Optional strings default to ''. Anything of the wrong type makes the whole payload invalid. */
function optional(v: unknown): string | null {
  if (v === undefined || v === null) return ''
  return typeof v === 'string' ? v.trim() : null
}

export function parsePayload(raw: unknown, origin: string): FeedbackPayload | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isType(r.type)) return null
  if (typeof r.message !== 'string' || typeof r.token !== 'string' || !r.token) return null
  const message = r.message.trim()
  if (!message || message.length > MESSAGE_MAX) return null
  // One line only, so it can't fake extra lines (like "Plan:") in the email.
  const discord = optional(r.discord)?.replace(/\s+/g, ' ') ?? null
  const planUrl = optional(r.planUrl)
  const website = optional(r.website)
  if (discord === null || planUrl === null || website === null) return null
  if (discord.length > DISCORD_MAX) return null
  if (planUrl && (planUrl.length > PLAN_URL_MAX || !planUrl.startsWith(`${origin}/#plan=`))) return null
  return { type: r.type, message, discord, planUrl, token: r.token, website }
}
