import { catalog } from './catalog'
import { initials, withPreview } from './preview'
import { PATHS, type Catalog, type Character } from './types'

const c = (id: string, preview?: string): Character =>
  ({ id, name: id, rarity: 5, element: 'Ice', path: 'Harmony', icon: '', ...(preview ? { preview } : {}) })
const cat: Catalog = new Map([c('a'), c('b'), c('p1', '4.8')].map(x => [x.id, x]))

test('withPreview adds every preview character without touching the input', () => {
  const ids = new Set(['a'])
  const out = withPreview(ids, cat)
  expect([...out].sort()).toEqual(['a', 'p1'])
  expect([...ids]).toEqual(['a'])
})

test('initials: first letter of the first two words', () => {
  expect(initials('Astra Yao')).toBe('AY')
  expect(initials('Ellen')).toBe('E')
  expect(initials('march 7th the hunt')).toBe('M7')
})

test('the catalog has the 5.0 previews, including the new Finality path', () => {
  expect(PATHS).toContain('Finality')
  expect(catalog.get('pre-afterflare')).toMatchObject({ name: 'Firefly · Afterflare', rarity: 5, element: 'Fire', path: 'Finality', preview: '5.0', icon: '/icons/characters/pre-afterflare.png' })
  expect(catalog.get('pre-hearthlorn')).toMatchObject({ name: 'Hearthlorn', rarity: 5, element: 'Physical', path: 'Harmony', preview: '5.0' })
  expect(catalog.get('pre-tb-finality')).toMatchObject({ name: 'Trailblazer (Finality)', rarity: 5, element: 'Wind', path: 'Finality', preview: '5.0' })
})

test('the catalog has Ellen and Astra Yao as 4.8 previews', () => {
  expect(catalog.get('pre-ellen')).toMatchObject({ name: 'Ellen', rarity: 5, element: 'Ice', path: 'Destruction', preview: '4.8' })
  expect(catalog.get('pre-astra')).toMatchObject({ name: 'Astra Yao', rarity: 5, element: 'Quantum', path: 'Harmony', preview: '4.8' })
})
