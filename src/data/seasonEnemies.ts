/**
 * Enemy names in one HSR Wiki season page (Memory of Chaos, Pure Fiction, Apocalyptic Shadow or Anomaly Arbitration).
 * A season that hasn't started gives nothing: its line-up is still a leak. `today` is YYYY/MM/DD, like the wiki's dates.
 */
export function seasonEnemies(wikitext: string, today: string): string[] {
  const start = /time_start\d*\s*=\s*(\d{4}\/\d{2}\/\d{2})/.exec(wikitext)?.[1]
  if (!start || start > today) return []
  const lineups = [...wikitext.matchAll(/^\|\s*(?:t\d+w\d+|\d+_w\d+|w\d+|enemies_\d+)\s*=([^\n]*)/gm)].map(m => m[1])
  // Names are split by ';', or by ',' with no space after it (a comma inside a name has one). Pure Fiction adds `{ text = 20 }`.
  const names = lineups.flatMap(l => l.replace(/\{[^}]*\}/g, '').trim().split(/;|,(?!\s)/)).map(n => n.replace(/\*\d+$/, '').trim())
  return [...new Set(names.filter(Boolean))]
}
