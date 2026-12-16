import { catalog } from './catalog'
import { periods } from './periods'
import { validatePeriod } from './validate'

const p1 = () => structuredClone(periods.find(p => p.id === 'p1')!)

test.each(periods.map(p => [p.id, p] as const))('period %s passes validation', (_id, p) => {
  expect(validatePeriod(p, catalog)).toEqual([])
})

test('reports a missing difficulty 4', () => {
  const p = p1() as any
  delete p.difficulties['4']
  expect(validatePeriod(p, catalog)).toContain('difficulties["4"] is missing')
})

test('reports missing rules, unknown ids, duplicate stages and lonely route groups', () => {
  const p = p1() as any
  delete p.rules
  p.fortune.push('nope1')
  p.difficulties['4'].stages.push({ ...p.difficulties['4'].stages[0] })
  p.difficulties['4'].stages.find((s: any) => s.id === '7B').routeGroup = 'x'
  const errs = validatePeriod(p, catalog)
  expect(errs).toContain('rules is missing')
  expect(errs).toContain('fortune: unknown character id nope1')
  expect(errs).toContain('difficulty 4: duplicate stage id 1')
  expect(errs).toContain('difficulty 4: route group 7 has only 1 stage')
})

const enemyFiles = new Set(Object.keys(import.meta.glob('../../public/enemies/*', { query: '?url' })).map(k => k.split('/').pop()))

test.each(periods.map(p => [p.id, p] as const))('period %s: every enemy icon file exists in public/enemies', (_id, p) => {
  for (const d of Object.values(p.difficulties))
    for (const s of d.stages)
      if (s.enemy?.icon) expect(enemyFiles.has(s.enemy.icon), `stage ${s.id}: ${s.enemy.icon}`).toBe(true)
})
