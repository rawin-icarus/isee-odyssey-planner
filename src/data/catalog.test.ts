import { catalog } from './catalog'
import { mapCharacter, mergeCatalog, type RawSrrCharacter } from './mapping'
import type { Character } from './types'

const base: RawSrrCharacter = { id: '1310', name: 'Firefly', rarity: 5, path: 'Warrior', element: 'Fire', icon: 'icon/character/1310.png' }

test('maps internal path and element names', () => {
  expect(mapCharacter(base)).toEqual({
    id: '1310', name: 'Firefly', rarity: 5, path: 'Destruction', element: 'Fire', icon: '/icons/characters/1310.png',
  })
})

test.each([
  ['Rogue', 'The Hunt'], ['Mage', 'Erudition'], ['Shaman', 'Harmony'], ['Warlock', 'Nihility'],
  ['Knight', 'Preservation'], ['Priest', 'Abundance'], ['Memory', 'Remembrance'], ['Elation', 'Elation'],
])('path %s → %s', (raw, path) => {
  expect(mapCharacter({ ...base, path: raw }).path).toBe(path)
})

test('Thunder element becomes Lightning', () => {
  expect(mapCharacter({ ...base, element: 'Thunder' }).element).toBe('Lightning')
})

test('March 7th gets a path suffix too', () => {
  expect(mapCharacter({ ...base, id: '1224', name: 'March 7th', path: 'Rogue' }).name).toBe('March 7th (The Hunt)')
  expect(['1001', '1224'].map(id => catalog.get(id)?.name)).toEqual(['March 7th (Preservation)', 'March 7th (The Hunt)'])
})
test('Trailblazer nickname gets path suffix', () => {
  expect(mapCharacter({ ...base, id: '8001', name: '{NICKNAME}', path: 'Warrior' }).name).toBe('Trailblazer (Destruction)')
})

test('unknown path throws', () => {
  expect(() => mapCharacter({ ...base, path: 'Wizard' })).toThrow('Unknown path: Wizard')
})

test('manual entries override and extend', () => {
  const firefly = mapCharacter(base)
  const newChar: Character = { id: '1600', name: 'Aaa New', rarity: 5, path: 'Harmony', element: 'Ice', icon: '/icons/characters/1600.png' }
  const out = mergeCatalog([firefly], [{ ...firefly, name: 'Firefly X' }, newChar])
  expect(out.map(c => c.name)).toEqual(['Aaa New', 'Firefly X'])
})
