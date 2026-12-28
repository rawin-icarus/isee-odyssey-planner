/**
 * After a patch: lists enemies that have now run in an endgame mode but aren't in src/data/enemies.json yet.
 * Reads the HSR Wiki, changes nothing. Seasons that haven't started are skipped. Run: npm run data:enemies
 */
import { enemies } from '../src/data/enemies'
import { seasonEnemies } from '../src/data/seasonEnemies'

const API = 'https://honkai-star-rail.fandom.com/api.php'
const MODES = ['Forgotten Hall', 'Pure Fiction', 'Apocalyptic Shadow', 'Anomaly Arbitration']
interface Page { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[] }

async function api(params: Record<string, string>) {
  const res = await fetch(`${API}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params })}`)
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`)
  return (await res.json() as { query: { allpages: Page[]; pages: Page[] } }).query
}

async function read(titles: string[]): Promise<Page[]> {
  const out: Page[] = []
  for (let i = 0; i < titles.length; i += 20) {
    out.push(...(await api({ titles: titles.slice(i, i + 20).join('|'), redirects: '1', prop: 'revisions', rvprop: 'content', rvslots: 'main' })).pages)
  }
  return out
}
const text = (p: Page) => p.revisions?.[0].slots.main.content ?? ''

const today = new Date().toISOString().slice(0, 10).replaceAll('-', '/')
const seasons = (await Promise.all(MODES.map(async mode =>
  read((await api({ list: 'allpages', apprefix: `${mode}/Stages/`, aplimit: '500' })).allpages.map(p => p.title))))).flat()
const lineups = seasons.map(p => seasonEnemies(text(p), today))

// A mode version, like "Cocolia (Complete)", is the same enemy.
const plain = (name: string) => name.replace(/ \((Bug|Complete|Illusion|Projection|Apocalyptic Shadow|Boss)\)$/, '')
/** Normal enemies whose wiki page isn't found under this name. */
const NORMAL = ['Ice Edge', 'Magical Girl Troupe']
const known = new Set([...enemies.values()].flatMap(e => [e.name, ...(e.also ?? [])]).concat(NORMAL))
const others = [...new Set(lineups.flat().map(plain))].filter(name => !known.has(name))
const fresh = (await read(others)).filter(p => !/\|\s*tier\s*=\s*Normal/.test(text(p)))

console.log(`${seasons.length} seasons, ${lineups.filter(l => !l.length).length} skipped (not started, or no line-up found)`)
console.log(fresh.length ? `Not in the list yet:\n${fresh.map(p => `  ${p.title}${p.missing ? ' (no wiki page with this name)' : ''}`).join('\n')}` : 'Nothing new.')
