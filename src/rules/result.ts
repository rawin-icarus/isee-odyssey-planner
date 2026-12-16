export type Result = { ok: true } | { ok: false; reason: string }
export const OK: Result = { ok: true }
export const fail = (reason: string): Result => ({ ok: false, reason })
