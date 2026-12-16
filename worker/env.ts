/** Just the parts of the Workers runtime this site uses, so no extra type package is needed. */
export interface KV {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
}

export interface Env {
  FEEDBACK_KV: KV
  /** "true" to accept feedback. Anything else pauses the form. */
  FEEDBACK_ENABLED?: string
  /** Emails per UTC day. Messages past it are kept in KV without an email. */
  FEEDBACK_DAILY_CAP?: string
  FEEDBACK_TO?: string
  /** Local dev only: log the email instead of sending it. */
  FEEDBACK_DRY_RUN?: string
  RESEND_API_KEY?: string
  TURNSTILE_SECRET?: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}
