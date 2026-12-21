import type { Catalog } from '../data/types'
import type { OwnedMap } from '../plan/storage'
import type { ConeMap } from '../plan/cones'
import { addCone, conesResult, type ImportResult } from './hoyolab'

/** The export format shared by Kel-Z's HSR Scanner and reliquary-archiver. Only these fields are read. */
export type Scan = { source: string; characters?: unknown; light_cones?: unknown }

const NO_CHARACTERS = 'This scan has no characters. Turn on character scanning in the tool and export again.'

export const isScan = (json: unknown): json is Scan =>
  !!json && typeof json === 'object' && typeof (json as { source?: unknown }).source === 'string' && !('retcode' in json)

export function parseScan(scan: Scan, catalog: Catalog): ImportResult {
  const owned: OwnedMap = {}
  const unknownIds: string[] = []
  for (const c of Array.isArray(scan.characters) ? scan.characters : []) {
    if (!c || (typeof c.id !== 'number' && typeof c.id !== 'string')) continue
    const id = String(c.id)
    if (!catalog.has(id)) { unknownIds.push(id); continue }
    owned[id] = Number.isInteger(c.eidolon) && c.eidolon >= 0 && c.eidolon <= 6 ? c.eidolon : null
  }
  if (!Object.keys(owned).length && !unknownIds.length) return { ok: false, error: NO_CHARACTERS }
  const cones: ConeMap = {}
  // location is the id of the character wearing it ('' = nobody).
  for (const l of Array.isArray(scan.light_cones) ? scan.light_cones : [])
    if (l && String(l.location) in owned) addCone(cones, String(l.location), l.id, l.superimposition)
  return { ok: true, owned, unknownIds, ...conesResult(cones) }
}
