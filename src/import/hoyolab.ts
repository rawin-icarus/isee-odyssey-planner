import type { Catalog } from '../data/types'
import { readCone, type ConeMap } from '../plan/cones'
import type { OwnedMap } from '../plan/storage'

/** cones is missing when the file has no light cone we can use (e.g. that scan was turned off): keep the ones here. */
export type ImportResult = { ok: true; owned: OwnedMap; unknownIds: string[]; cones?: ConeMap } | { ok: false; error: string }

const NOT_JSON = "That isn't a HoYoLAB response or a scanner file. Right-click the info? request → Copy → Copy response (if there are two, try the other one), or use the scanner's .json file."
const INDEX = 'This is the index request, which only lists a few characters. In the filter, type avatar/info and copy that one.'
const NO_LIST = 'No character list found. Make sure you copied the avatar/info request, not another one.'

/** Notes a character's light cone. One newer than our data is kept too: it shows once the data is updated. */
export function addCone(cones: ConeMap, charId: string, id: unknown, s: unknown) {
  const cone = readCone({ id: String(id), s })
  if (cone) cones[charId] = cone
}
export const conesResult = (cones: ConeMap) => (Object.keys(cones).length ? { cones } : {})

/** Parses the Battle Chronicle avatar/info response in the browser. Only id, rank (Eidolon) and the light cone (equip) are read. */
export function parseHoyolab(text: string, catalog: Catalog): ImportResult {
  let json: unknown
  try {
    json = JSON.parse(text.trim())
  } catch {
    return { ok: false, error: NOT_JSON }
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { ok: false, error: NOT_JSON }
  const { retcode, data } = json as { retcode?: unknown; data?: { avatar_list?: unknown; stats?: unknown } | null }
  if (retcode !== 0) return { ok: false, error: `HoYoLAB returned an error (retcode ${String(retcode)}). Refresh Battle Chronicle while logged in and copy again.` }
  // The index response also has avatar_list (a short showcase) but carries account stats; avatar/info never does.
  if (data && typeof data === 'object' && 'stats' in data) return { ok: false, error: INDEX }
  const list = data?.avatar_list
  if (!Array.isArray(list)) return { ok: false, error: NO_LIST }

  const owned: OwnedMap = {}
  const unknownIds: string[] = []
  const cones: ConeMap = {}
  for (const a of list) {
    if (!a || (typeof a.id !== 'number' && typeof a.id !== 'string')) continue
    const id = String(a.id)
    if (!catalog.has(id)) { unknownIds.push(id); continue }
    owned[id] = Number.isInteger(a.rank) && a.rank >= 0 && a.rank <= 6 ? a.rank : null
    addCone(cones, id, a.equip?.id, a.equip?.rank)
  }
  return { ok: true, owned, unknownIds, ...conesResult(cones) }
}

export function diffOwned(prev: OwnedMap, next: OwnedMap): { added: string[]; removed: string[] } {
  return {
    added: Object.keys(next).filter(id => !(id in prev)),
    removed: Object.keys(prev).filter(id => !(id in next)),
  }
}
