import { expect, test } from 'vitest'
import { coneIcon, conesOfPath, lightCones } from './lightcones'
import { PATHS } from './types'

const pictures = import.meta.glob('../../public/icons/light-cones/*.png')

test('every light cone has a known path, a rarity and a picture', () => {
  expect(lightCones.size).toBeGreaterThan(150)
  for (const c of lightCones.values()) {
    expect(PATHS).toContain(c.path)
    expect([3, 4, 5]).toContain(c.rarity)
    expect(`../../public${coneIcon(c.id)}` in pictures, c.name).toBe(true)
  }
})

test('a path lists 5★ first, then the newest', () => {
  const list = conesOfPath('Destruction')
  expect(list.every(c => c.path === 'Destruction')).toBe(true)
  const key = list.map(c => c.rarity * 1e6 + Number(c.id))
  expect(key).toEqual([...key].sort((a, b) => b - a))
  expect(list.at(-1)!.rarity).toBe(3)
})
