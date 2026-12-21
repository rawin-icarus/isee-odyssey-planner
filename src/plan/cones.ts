/** An equipped light cone: its game id and Superimposition (1–5). */
export interface Cone { id: string; s: number }
/** Character id → the light cone on them. */
export type ConeMap = Record<string, Cone>

export function readCone(raw: unknown): Cone | null {
  if (!raw || typeof raw !== 'object') return null
  const { id, s } = raw as { id?: unknown; s?: unknown }
  return typeof id === 'string' && /^\d+$/.test(id) && Number.isInteger(s) && (s as number) >= 1 && (s as number) <= 5 ? { id, s: s as number } : null
}

const mapCones = (raw: unknown, read: (v: unknown) => Cone | null): ConeMap =>
  Object.fromEntries((raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [])
    .flatMap(([charId, v]) => { const c = read(v); return c ? [[charId, c]] : [] }))

export const readCones = (raw: unknown): ConeMap => mapCones(raw, readCone)

/** Links write a light cone as "23025.1" (id, then Superimposition). */
export const packCones = (cones: ConeMap): Record<string, string> =>
  Object.fromEntries(Object.entries(cones).map(([charId, c]) => [charId, `${c.id}.${c.s}`]))
export const unpackCones = (raw: unknown): ConeMap => mapCones(raw, v => {
  const [id, s] = typeof v === 'string' ? v.split('.') : []
  return readCone({ id, s: Number(s) })
})

export const sameCone = (a: Cone | undefined, b: Cone | undefined) => a?.id === b?.id && a?.s === b?.s

export const pickCones = (cones: ConeMap, keep: (charId: string) => boolean): ConeMap =>
  Object.fromEntries(Object.entries(cones).filter(([charId]) => keep(charId)))

/** "Add and update": the characters in the file (`fileIds`) take its light cone or none, everyone else keeps theirs. */
export const mergeCones = (prev: ConeMap, incoming: ConeMap | undefined, fileIds: string[]): ConeMap =>
  incoming ? { ...pickCones(prev, id => !fileIds.includes(id)), ...incoming } : prev

export const renameCones = (cones: ConeMap, aliases: Record<string, string>): ConeMap =>
  Object.fromEntries(Object.entries(cones).map(([charId, c]) => [aliases[charId] ?? charId, c]))

/** `cones` with one character's light cone changed (null = none). */
export function withCone(cones: ConeMap, charId: string, cone: Cone | null): ConeMap {
  const { [charId]: _old, ...others } = cones // eslint-disable-line @typescript-eslint/no-unused-vars
  return cone ? { ...others, [charId]: cone } : others
}
