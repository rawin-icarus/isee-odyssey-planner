import LZString from 'lz-string'
import type { Catalog } from '../data/types'
import { packBox, unpackBox } from './share'
import type { OwnedMap } from './storage'

/** A link that carries only My characters. The part after # stays in the browser: it never reaches the server. */
export const charsLink = (owned: OwnedMap, base: string) =>
  `${base}#chars=${LZString.compressToEncodedURIComponent(JSON.stringify({ v: 1, o: packBox(owned) }))}`

export const CHARS_BROKEN = 'This characters link is broken or from a newer version.'

export type CharsRead = { status: 'none' } | { status: 'broken' } | { status: 'ok'; owned: OwnedMap; unknownIds: string[] }

/** Reads the address bar's hash, or any pasted text with the link in it. */
export function readChars(text: string, catalog: Catalog): CharsRead {
  const m = /#chars=([\w+\-$%]*)/.exec(text)
  if (!m) return { status: 'none' }
  try {
    // Some chat apps percent-encode the link.
    const c = JSON.parse(LZString.decompressFromEncodedURIComponent(decodeURIComponent(m[1])) || 'null')
    const all = Object.entries((c?.v === 1 && unpackBox(c.o)) || {})
    const known = all.filter(([id]) => catalog.has(id))
    if (!known.length) return { status: 'broken' }
    return { status: 'ok', owned: Object.fromEntries(known), unknownIds: all.map(([id]) => id).filter(id => !catalog.has(id)) }
  } catch {
    return { status: 'broken' }
  }
}
