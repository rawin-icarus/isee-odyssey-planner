import type { Catalog, Period } from './types'

/** Checks a period file for mistakes that would break the site. Returns one message per problem; [] means valid. */
export function validatePeriod(p: Period, catalog: Catalog): string[] {
  const errs: string[] = []
  if (!p.rules) errs.push('rules is missing')
  for (const key of ['trials', 'fortune', 'fairwind'] as const) {
    if (!Array.isArray(p[key])) { errs.push(`${key} is missing`); continue }
    for (const id of p[key]) if (!catalog.has(id)) errs.push(`${key}: unknown character id ${id}`)
  }
  const d4 = p.difficulties?.['4']
  if (!d4) errs.push('difficulties["4"] is missing')
  for (const [name, d] of Object.entries(p.difficulties ?? {})) {
    if (!Array.isArray(d.stages) || d.stages.length === 0) { errs.push(`difficulty ${name}: no stages`); continue }
    const seen = new Set<string>()
    const groups = new Map<string, number>()
    for (const s of d.stages) {
      if (seen.has(s.id)) errs.push(`difficulty ${name}: duplicate stage id ${s.id}`)
      seen.add(s.id)
      if (s.routeGroup) groups.set(s.routeGroup, (groups.get(s.routeGroup) ?? 0) + 1)
    }
    for (const [g, n] of groups) if (n < 2) errs.push(`difficulty ${name}: route group ${g} has only 1 stage`)
  }
  return errs
}
