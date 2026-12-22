/**
 * Builds src/data/characters.json and src/data/lightcones.json, and copies icons into public/icons/ from the
 * community repo Mar-7th/StarRailRes, made small (any icon you added by hand too). Run: npm run data:characters
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { ELEMENT_MAP, PATH_MAP, mapCharacter, type RawSrrCharacter } from '../src/data/mapping'

const RAW = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = (...p: string[]) => join(root, 'public', 'icons', ...p)

async function download(url: string, dest: string): Promise<boolean> {
  if (existsSync(dest)) return false
  const res = await fetch(url)
  if (!res.ok) { console.warn(`  skip ${url} (${res.status})`); return false }
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  return true
}

async function inBatches<T>(items: T[], size: number, fn: (t: T) => Promise<boolean>): Promise<number> {
  let n = 0
  for (let i = 0; i < items.length; i += size) {
    const done = await Promise.all(items.slice(i, i + size).map(fn))
    n += done.filter(Boolean).length
  }
  return n
}

/** Widest each kind is shown, times 3 for sharp phone screens. */
const ICON_WIDTH = { characters: 144, 'light-cones': 128, paths: 64, elements: 64 }

/** Resizes and compresses the icons that aren't small yet. Done ones are left alone, so running again changes nothing. */
async function shrinkIcons(): Promise<number> {
  let n = 0
  for (const [dir, width] of Object.entries(ICON_WIDTH)) {
    await inBatches(readdirSync(pub(dir)).filter(f => f.endsWith('.png')), 8, async f => {
      const file = pub(dir, f)
      const image = sharp(readFileSync(file))
      const meta = await image.metadata()
      if (meta.isPalette && meta.width <= width) return false
      writeFileSync(file, await image.resize({ width, withoutEnlargement: true }).png({ palette: true, quality: 90, effort: 10 }).toBuffer())
      n++
      return true
    })
  }
  return n
}

const res = await fetch(RAW + 'index_new/en/characters.json')
if (!res.ok) throw new Error(`Fetch failed: ${res.status}`)
const raw = Object.values(await res.json() as Record<string, RawSrrCharacter>)
const chars = raw.map(mapCharacter).sort((a, b) => a.id.localeCompare(b.id))
writeFileSync(join(root, 'src/data/characters.json'), JSON.stringify(chars, null, 2) + '\n')

let icons = await inBatches(raw, 8, r => download(RAW + r.icon, pub('characters', `${r.id}.png`)))
icons += await inBatches(Object.entries(ELEMENT_MAP), 8, ([srr, el]) => download(`${RAW}icon/element/${srr}.png`, pub('elements', `${el}.png`)))
const pathsRes = await fetch(RAW + 'index_new/en/paths.json')
const paths = Object.values(await pathsRes.json() as Record<string, { id: string; icon: string }>)
icons += await inBatches(paths.filter(p => PATH_MAP[p.id]), 8, p => download(RAW + p.icon, pub('paths', `${PATH_MAP[p.id]}.png`)))

const conesRes = await fetch(RAW + 'index_new/en/light_cones.json')
if (!conesRes.ok) throw new Error(`Fetch failed: ${conesRes.status}`)
const rawCones = Object.values(await conesRes.json() as Record<string, { id: string; name: string; rarity: number; path: string; icon: string }>)
const cones = rawCones.map(({ id, name, rarity, path }) => {
  if (!PATH_MAP[path]) throw new Error(`Unknown path: ${path}`)
  return { id, name, rarity, path: PATH_MAP[path] }
}).sort((a, b) => a.id.localeCompare(b.id))
writeFileSync(join(root, 'src/data/lightcones.json'), JSON.stringify(cones, null, 2) + '\n')
icons += await inBatches(rawCones, 8, r => download(RAW + r.icon, pub('light-cones', `${r.id}.png`)))
console.log(`${chars.length} characters, ${cones.length} light cones, ${icons} new icons, ${await shrinkIcons()} icons made smaller`)
