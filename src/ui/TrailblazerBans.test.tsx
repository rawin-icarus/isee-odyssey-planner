import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

// Female Trailblazer: 8002 Physical Destruction, 8004 Fire Preservation, 8006 Imaginary Harmony, 8008 Ice Remembrance, 8010 Lightning Elation.
const REAL = 'iop.plan.v1.p1', CUSTOM = 'iop.plan.v1.p1.custom'
const saved = (key: string) => JSON.parse(localStorage.getItem(key)!)
const poolTb = () => screen.queryAllByRole('button', { name: /^Trailblazer \(/ }).filter(b => !b.getAttribute('aria-label')!.includes('Finality'))
const spot = () => screen.getByRole('button', { name: /^Team 1 spot 1: Trailblazer/ })

async function start(roster: string[], ban: string[]) {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '8008': 6, '1005': 0 }))
  const stages = Object.fromEntries(['1', '2'].map(id => [id, 0]))
  localStorage.setItem(REAL, JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster, friend: null, slots: {}, route: {}, notes: {}, stageTeams: stages }))
  const user = userEvent.setup()
  render(<App />)
  const custom = async () => {
    await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom bans')
    const box = within(screen.getByRole('dialog', { name: 'Edit custom bans' }))
    for (const b of ban) await user.click(box.getByRole('button', { name: b }))
    await user.click(box.getByRole('button', { name: 'Done' }))
  }
  return { user, custom }
}
const openMenu = async (user: ReturnType<typeof userEvent.setup>, card: HTMLElement) => {
  await user.click(within(card).getByRole('button', { name: 'Change Trailblazer path' }))
  return within(screen.getByRole('listbox', { name: 'Trailblazer path' }))
}

test('a placed Trailblazer whose element gets banned is marked, can switch path, and keeps spot and stages', async () => {
  const { user, custom } = await start(['8008', '1005'], ['Ice'])
  const before = localStorage.getItem(REAL)
  await custom()
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: Trailblazer (Remembrance) · Ice is banned')
  const menu = await openMenu(user, spot())
  expect(menu.getByRole('option', { name: /^Remembrance · Ice · Ice is banned/ })).not.toHaveAttribute('aria-disabled')
  await user.click(menu.getByRole('option', { name: /^Preservation/ }))
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: Trailblazer (Preservation)')
  expect(saved(CUSTOM)).toMatchObject({ roster: ['8004', '1005'], stageTeams: { '1': 0, '2': 0 } })
  expect(saved(CUSTOM).slots['1'][0]).toBe('8004')
  expect(localStorage.getItem(REAL)).toBe(before)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Period 1')
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: Trailblazer (Remembrance)')
})

test('a path the real period bans opens up once its ban is lifted', async () => {
  const { user, custom } = await start(['8008'], ['Imaginary'])
  await custom()
  const menu = await openMenu(user, spot())
  await user.click(menu.getByRole('option', { name: /^Harmony/ }))
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: Trailblazer (Harmony)')
})

test('banned paths are marked in the menu but can be picked, like other banned characters', async () => {
  const { user, custom } = await start(['8008'], ['Fire', 'Elation'])
  await custom()
  let menu = await openMenu(user, spot())
  const marked = menu.getAllByRole('option').filter(o => /is banned/.test(o.getAttribute('aria-label')!)).map(o => o.getAttribute('aria-label')!.split(' · ')[0])
  expect(marked).toEqual(['Preservation', 'Elation'])
  await user.click(menu.getByRole('option', { name: /^Preservation/ }))
  expect(spot()).toHaveAccessibleName('Team 1 spot 1: Trailblazer (Preservation) · Fire is banned')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Period 1')
  menu = await openMenu(user, spot())
  expect(menu.getByRole('option', { name: /^Harmony/ })).toHaveAttribute('aria-disabled', 'true')
})

test('before placing, a banned path can be picked and stays picked', async () => {
  const { user, custom } = await start([], ['Fire'])
  await custom()
  const menu = await openMenu(user, poolTb()[0])
  await user.click(menu.getByRole('option', { name: /^Preservation/ }))
  expect(poolTb()[0]).toHaveAccessibleName(/^Trailblazer \(Preservation\).*Fire is banned/)
})

test('a path picked before placing and banned later gives way to an allowed one, also with Hide banned on', async () => {
  const { user, custom } = await start([], ['Fire'])
  const menu = await openMenu(user, poolTb()[0])
  await user.click(menu.getByRole('option', { name: /^Preservation/ }))
  expect(poolTb()[0]).toHaveAccessibleName(/^Trailblazer \(Preservation\)/)
  await custom()
  await user.click(screen.getByRole('button', { name: 'Hide banned' }))
  expect(poolTb()).toHaveLength(1)
  expect(poolTb()[0]).toHaveAccessibleName(/^Trailblazer \(Remembrance\)/)
})
