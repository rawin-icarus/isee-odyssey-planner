import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../data/periods'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
import App from './App'

// One upcoming character, whatever the real data says after a patch day.
vi.mock('../data/catalog', async original => {
  const real = await original<typeof import('../data/catalog')>()
  const released = real.allCharacters.filter(c => !c.preview)
  const allCharacters = [...released, { ...released.find(c => c.id === '1310')!, id: 'pre-new', name: 'Newcomer', preview: '9.9' }]
  return { allCharacters, catalog: new Map(allCharacters.map(c => [c.id, c])) }
})

const CUSTOM = 'iop.plan.v1.p1.custom'
const TITLE = 'Trial, Fortune and Fairwind'
const p1 = periods.find(p => p.id === 'p1')!
const [PHAINON, SABER, LINGSHA, ROBIN] = p1.trials
const dialog = () => within(screen.getByRole('dialog', { name: TITLE }))
const popup = () => within(screen.getByRole('dialog', { name: 'Edit custom bans' }))
const tab = (name: string) => dialog().getByRole('button', { name: new RegExp(`^${name} \\d+/\\d+$`) })
const char = (name: string) => dialog().getByRole('button', { name: new RegExp(`^${name} · `) })
const order = () => dialog().getAllByRole('button', { name: / · / }).map(b => b.getAttribute('aria-label')!.split(' · ')[0])
const saved = () => JSON.parse(localStorage.getItem(CUSTOM)!)
const section = (title: string) => within(screen.getByRole('heading', { name: title }).closest('section')!)

/** Opens Custom (and its pop-up) as a player with Kafka, Firefly and the male Trailblazer. */
async function openCustom(owned: object = { '1005': 0, '1310': 2, '8001': 6 }) {
  localStorage.setItem('iop.owned.v1', JSON.stringify(owned))
  const user = userEvent.setup()
  render(<App />)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom')
  return user
}
async function openDialog(owned?: object) {
  const user = await openCustom(owned)
  await user.click(popup().getByRole('button', { name: `Change ${TITLE}` }))
  return user
}

test('both buttons are only there in Custom', async () => {
  const user = await openCustom()
  expect(screen.getByRole('button', { name: `Change ${TITLE} characters` })).toHaveTextContent('Change')
  await user.click(popup().getByRole('button', { name: 'Done' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Period 1')
  expect(screen.queryByRole('button', { name: new RegExp(`^Change ${TITLE}`) })).toBeNull()
})

test('the pop-up button closes the pop-up and opens the window; closing it gives the focus back', async () => {
  const user = await openDialog()
  expect(screen.queryByRole('dialog', { name: 'Edit custom bans' })).toBeNull()
  expect(tab('Trial')).toHaveTextContent('Trial 4/4')
  expect(tab('Fortune')).toHaveTextContent('Fortune 10/10')
  expect(tab('Fairwind')).toHaveTextContent('Fairwind 4/4')
  await user.click(dialog().getByRole('button', { name: 'Done' }))
  expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull()
  expect(screen.getByRole('button', { name: /^Edit bans/ })).toHaveFocus()
})

test('the Roster button opens it, and Esc gives the focus back', async () => {
  const user = await openCustom()
  const change = screen.getByRole('button', { name: `Change ${TITLE} characters` })
  await user.click(change)
  expect(tab('Trial')).toHaveAttribute('aria-pressed', 'true')
  await user.keyboard('{Escape}')
  expect(change).toHaveFocus()
})

test('a full list asks to take one out first; then another fits, and Roster follows', async () => {
  const user = await openDialog()
  await user.click(char('Kafka'))
  expect(screen.getByText('Trial is full (4/4). Take one out first.')).toBeInTheDocument()
  expect(char('Kafka')).toHaveAttribute('aria-pressed', 'false')
  await user.click(char('Robin'))
  expect(tab('Trial')).toHaveTextContent('Trial 3/4')
  await user.click(char('Kafka'))
  expect(saved().specials).toEqual({ trials: [PHAINON, SABER, LINGSHA, '1005'] })
  await user.click(dialog().getByRole('button', { name: 'Done' }))
  expect(section('Trial characters').getByRole('button', { name: /^Kafka/ })).toBeInTheDocument()
  expect(section('Trial characters').queryByRole('button', { name: /^Robin/ })).toBeNull()
})

test("the tab's own characters come first and stay in place while tapping", async () => {
  const user = await openDialog()
  const before = order()
  expect(new Set(before.slice(0, 4))).toEqual(new Set(['Phainon', 'Saber', 'Lingsha', 'Robin']))
  await user.click(char('Robin'))
  await user.click(char('Kafka'))
  expect(order()).toEqual(before)
  await user.click(tab('Fortune'))
  await user.click(tab('Trial'))
  expect(order().slice(0, 4)).toContain('Kafka')
})

test('Reset works once the open tab changed, and only resets that tab', async () => {
  const user = await openDialog()
  const reset = () => dialog().getByRole('button', { name: 'Reset to Period 1' })
  expect(reset()).toBeDisabled()
  await user.click(char('Robin'))
  expect(reset()).toBeEnabled()
  await user.click(tab('Fairwind'))
  expect(reset()).toBeDisabled()
  await user.click(char('Boothill'))
  await user.click(reset())
  expect(saved().specials).toEqual({ trials: [PHAINON, SABER, LINGSHA] })
  expect(tab('Fairwind')).toHaveTextContent('Fairwind 4/4')
  expect(ROBIN).toBe('1309')
})

test('search works, and the Trailblazer shows once per path, in the gender you play', async () => {
  const count = async (owned: object) => {
    const user = await openDialog(owned)
    await user.type(dialog().getByRole('searchbox'), 'trailblazer')
    return dialog().getAllByRole('button', { name: /^Trailblazer/ }).map(b => b.querySelector('img')!.getAttribute('src')!.match(/\d{4}/)![0])
  }
  const ids = await count({ '8002': 0 })
  expect(ids.length).toBeGreaterThan(1)
  expect(ids.every(id => Number(id) % 2 === 0)).toBe(true)
})

test('an upcoming Trial shows once on Roster, never as owned, and joins as the trial version', async () => {
  const user = await openDialog()
  expect(section('Upcoming').getByRole('button', { name: /^Newcomer/ })).toBeInTheDocument()
  await user.click(char('Robin'))
  await user.click(char('Newcomer'))
  await user.click(dialog().getByRole('button', { name: 'Done' }))
  // Looked up each time: Roster draws it again once it is in a team.
  const tile = () => section('Trial characters').getByRole('button', { name: /^Newcomer/ })
  expect(within(tile()).queryByText('Owned')).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Upcoming' })).toBeNull()
  await user.click(tile())
  expect(saved().roster).toEqual(['pre-new'])
  expect(saved()).not.toHaveProperty('ownTrials')
  await user.click(tile())
  expect(saved().roster).toEqual([])
})

test('a shared custom plan can be changed without saving anything', async () => {
  location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: { elements: [], paths: [] }, specials: { trials: ['1005'] } }, null)}`
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: `Change ${TITLE} characters` }))
  expect(tab('Trial')).toHaveTextContent('Trial 1/4')
  await user.click(char('Robin'))
  expect(tab('Trial')).toHaveTextContent('Trial 2/4')
  expect(localStorage.getItem(CUSTOM)).toBeNull()
})

test('a character in the list this site does not know leaves room for another', async () => {
  localStorage.setItem(CUSTOM, JSON.stringify({ ...emptyPlan(p1), bans: { elements: [], paths: [] }, specials: { trials: ['gone', PHAINON, SABER, LINGSHA] } }))
  const user = await openDialog()
  expect(tab('Trial')).toHaveTextContent('Trial 3/4')
  await user.click(char('Kafka'))
  expect(saved().specials.trials).toEqual([PHAINON, SABER, LINGSHA, '1005'])
})

describe('a path of a character you own is a Trial', () => {
  // March 7th: 1001 Preservation, 1224 The Hunt. Owning one path means owning all.
  const start = async (owned: object, roster: string[]) => {
    localStorage.setItem('iop.owned.v1', JSON.stringify(owned))
    localStorage.setItem(CUSTOM, JSON.stringify({ ...emptyPlan(p1), roster, teams: undefined, bans: { elements: [], paths: [] }, specials: { trials: ['1224'] } }))
    const user = userEvent.setup()
    render(<App />)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom')
    await user.click(popup().getByRole('button', { name: 'Done' }))
    return user
  }

  test('ticked with another path only: your own copy joins, and the trial can still be chosen', async () => {
    const user = await start({ '1001': 6 }, [])
    await user.click(section('Trial characters').getByRole('button', { name: /^March 7th/ }))
    expect(saved().ownTrials).toEqual(['1224'])
    await user.click(screen.getAllByRole('button', { name: 'Add a light cone' })[0])
    await user.click(screen.getByRole('radio', { name: 'Trial' }))
    expect(saved().roster).toEqual(['1224'])
    expect(saved()).not.toHaveProperty('ownTrials')
  })

  test('changing to that path in a team keeps your own copy', async () => {
    const user = await start({ '1001': 6, '1224': 2 }, ['1001'])
    await user.click(screen.getAllByRole('button', { name: /path/i })[0])
    await user.click(screen.getByRole('option', { name: /^The Hunt/ }))
    expect(saved()).toMatchObject({ roster: ['1224'], ownTrials: ['1224'] })
  })
})
