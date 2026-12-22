import type { Catalog } from '../data/types'
import type { OwnedMap } from '../plan/storage'
import { parseHoyolab, type ImportResult } from './hoyolab'
import { isScan, parseScan } from './scanner'

/** maybePartial: the file may leave out characters the player owns, so replacing the list needs a warning. */
export type AnyImportResult = ImportResult & { maybePartial?: boolean }

const noneFound = (unknown: number) => (unknown
  ? `No characters found that this site knows, so nothing was changed. ${unknown} not recognised (newer than our data).`
  : 'No characters found, so nothing was changed.')

/** Works out whether the text is a HoYoLAB response or a scanner export, then reads it. */
export function parseImport(text: string, catalog: Catalog): AnyImportResult {
  let json: unknown
  try { json = JSON.parse(text.trim()) } catch { /* parseHoyolab reports it */ }
  const scan = isScan(json) ? json : null
  const r = scan ? parseScan(scan, catalog) : parseHoyolab(text, catalog)
  if (r.ok && !Object.keys(r.owned).length) return { ok: false, error: noneFound(r.unknownIds.length) }
  // reliquary-archiver exports the whole account. Kel-Z can filter by level or rarity; unknown tools might too.
  return r.ok ? { ...r, maybePartial: !!scan && scan.source !== 'reliquary_archiver' } : r
}

/** Keeps every ticked character and adds the scan's. The scan's Eidolon wins when it has one. */
export function mergeOwned(prev: OwnedMap, scan: OwnedMap): OwnedMap {
  const next = { ...prev }
  for (const [id, e] of Object.entries(scan)) next[id] = e ?? prev[id] ?? null
  return next
}
