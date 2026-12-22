import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { encodePlan } from '../plan/share'
import { fxPlan } from '../test/fixtures'
import App from './App'

// March 7th: 1001 Ice Preservation, 1224 Imaginary The Hunt. Period 1 bans Imaginary and The Hunt.
const REAL = 'iop.plan.v1.p1'
const saved = () => JSON.parse(localStorage.getItem(REAL)!)
const pool = () => screen.queryAllByRole('button', { name: /^March 7th \(/ })
const spot = (n = 1) => screen.getByRole('button', { name: new RegExp(`^Team 1 spot ${n}: March 7th`) })
const badge = { name: 'Change March 7th path' }

function start(owned: Record<string, number | null>, roster: string[] = [], cones = {}) {
  localStorage.setItem('iop.owned.v1', JSON.stringify(owned))
  localStorage.setItem('iop.cones.v1', JSON.stringify(cones))
  localStorage.setItem(REAL, JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster, friend: null, slots: {}, route: {}, notes: {}, stageTeams: { 1: 0 } }))
  render(<App />)
  return userEvent.setup()
}
const customBans = async (user: ReturnType<typeof userEvent.setup>, ...bans: string[]) => {
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom bans')
  const box = within(screen.getByRole('dialog', { name: 'Edit custom bans' }))
  for (const b of bans) await user.click(box.getByRole('button', { name: b }))
  await user.click(box.getByRole('button', { name: 'Done' }))
}
const openMenu = async (user: ReturnType<typeof userEvent.setup>, card: HTMLElement) => {
  await user.click(within(card).getByRole('button', badge))
  return within(screen.getByRole('listbox', { name: 'March 7th path' }))
}

test.each([['both paths', { 1001: 6, 1224: 2 }], ['only The Hunt', { 1224: 2 }]])('owning %s: one card, on the path that is not banned', async (_, owned) => {
  const user = start(owned)
  expect(pool()).toHaveLength(1)
  expect(pool()[0]).toHaveAccessibleName(/^March 7th \(Preservation\)/)
  const menu = await openMenu(user, pool()[0])
  expect(menu.getAllByRole('option').map(o => o.getAttribute('aria-label'))).toEqual(['Preservation · Ice', 'The Hunt · Imaginary · Imaginary is banned'])
  expect(menu.getByRole('option', { name: /^The Hunt/ })).toHaveAttribute('aria-disabled', 'true')
})

test('switching path in a team keeps the spot and the stage, and shows that path\'s Eidolon and light cone', async () => {
  const user = start({ 1001: 6, 1224: 2 }, ['1001'], { 1224: { id: '21004', s: 5 } })
  await customBans(user, 'Imaginary', 'The Hunt') // Lifts both bans.
  expect(within(spot()).getByRole('button', { name: 'Change Eidolon: E6' })).toBeInTheDocument()
  await user.click((await openMenu(user, spot())).getByRole('option', { name: /^The Hunt/ }))
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: March 7th (The Hunt)')
  expect(within(spot()).getByRole('button', { name: 'Change Eidolon: E2' })).toBeInTheDocument()
  expect(within(spot()).getByRole('button', { name: /^Change light cone: .* S5$/ })).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem(REAL + '.custom')!)).toMatchObject({ roster: ['1224'], stageTeams: { 1: 0 } })
})

test('the Trailblazer and March 7th each have their own path menu', async () => {
  const user = start({ 1001: 6, 8008: 6 }, ['1001', '8008'])
  await user.click(screen.getAllByRole('button', { name: 'Change Trailblazer path' })[0])
  await user.click(screen.getByRole('option', { name: /^Destruction/ }))
  expect(saved().roster).toEqual(['1001', '8002'])
})

test('a filter finds her by either path', async () => {
  const user = start({ 1001: 6 })
  await user.click(screen.getByRole('button', { name: 'Filter The Hunt' }))
  expect(pool()).toHaveLength(1)
  expect(pool()[0]).toHaveAccessibleName(/^March 7th \(The Hunt\)/)
  await user.click(screen.getByRole('button', { name: 'Filter The Hunt' }))
  expect(pool()[0]).toHaveAccessibleName(/^March 7th \(Preservation\)/)
})

test('an old plan with both paths keeps both; picking the path that is already in a team says why not', async () => {
  const user = start({ 1001: 6, 1224: 2 }, ['1224', '1001'])
  expect(spot(1)).toHaveAccessibleName(/The Hunt/)
  expect(spot(2)).toHaveAccessibleName(/Preservation/)
  await user.click((await openMenu(user, spot(1))).getByRole('option', { name: /^Preservation/ }))
  expect(screen.getByText('Only one March 7th per roster')).toBeInTheDocument()
  expect(saved().roster).toEqual(['1224', '1001'])
  await user.click(screen.getByRole('tab', { name: /Stages/ }))
  expect(screen.getAllByLabelText(/Only one March 7th per roster/).length).toBeGreaterThan(0)
})

test('an old share link with both paths opens with both', () => {
  localStorage.clear()
  location.hash = '#plan=' + encodePlan(fxPlan({ periodId: 'p1', roster: ['1001', '1224'], teams: [['1001', '1224', null, null], ...Array.from({ length: 5 }, () => [null, null, null, null])] }), { 1001: 6, 1224: 2 })
  render(<App />)
  expect(spot(1)).toHaveAccessibleName(/Preservation/)
  expect(spot(2)).toHaveAccessibleName(/The Hunt/)
  location.hash = ''
})
