import { enemies, findEnemies, UNKNOWN_ICON } from './enemies'
import { periods } from './periods'
import { ELEMENTS } from './types'

const pictures = Object.keys(import.meta.glob('/public/enemies/*')).map(p => p.split('/').pop())
const all = [...enemies.values()]
const names = (...args: Parameters<typeof findEnemies>) => findEnemies(...args).map(e => e.short ?? e.name)

test('36 bosses and 43 elites, each with its own picture file', () => {
  expect(all.filter(e => e.kind === 'boss')).toHaveLength(36)
  expect(all.filter(e => e.kind === 'elite')).toHaveLength(43)
  expect(new Set(all.map(e => e.icon)).size).toBe(79)
  expect(pictures).toEqual(expect.arrayContaining([...all.map(e => e.icon), UNKNOWN_ICON]))
})

test('weaknesses and resistances never overlap and use real elements', () => {
  for (const e of all) {
    const used = [...e.weaknesses, ...Object.keys(e.resistances)]
    expect(new Set(used).size, e.name).toBe(used.length)
    expect(used.every(x => (ELEMENTS as string[]).includes(x)), e.name).toBe(true)
  }
})

test('every Period 1 enemy is in the list with the same stats', () => {
  for (const { enemy } of periods.find(p => p.id === 'p1')!.difficulties['4'].stages) {
    if (!enemy) continue
    const listed = all.find(e => e.icon === enemy.icon)
    expect(listed, enemy.name).toBeDefined()
    expect([...listed!.weaknesses].sort(), enemy.name).toEqual([...enemy.weaknesses!].sort())
    expect(listed!.resistances, enemy.name).toEqual(enemy.resistances)
  }
})

test('without a search, shows one kind, narrowed by weakness', () => {
  expect(findEnemies('elite', null, '')).toHaveLength(43)
  const ice = findEnemies('boss', 'Ice', '')
  expect(ice.length).toBeGreaterThan(0)
  expect(ice.every(e => e.kind === 'boss' && e.weaknesses.includes('Ice'))).toBe(true)
})

test('search finds nicknames, other forms and names without accents, in both kinds', () => {
  expect(names('elite', null, 'nikador')).toEqual(['Nikador'])
  expect(names('elite', null, ' The Giver ')).toEqual(['Nikador'])
  expect(names('boss', null, 'samvartasthayi')).toEqual(['Asat Pramad'])
  expect(names('boss', null, 'harbinger')).toEqual(['Dark SAM'])
  expect(names('boss', null, 'malefic ape')).toEqual(['Abundance Sprite: Malefic Ape'])
  expect(names('boss', null, 'zzz')).toEqual([])
})
