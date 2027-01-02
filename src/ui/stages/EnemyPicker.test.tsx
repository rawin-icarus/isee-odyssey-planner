import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../../data/periods'
import { emptyPlan } from '../../plan/plan'
import { encodePlan } from '../../plan/share'
import App from '../App'

const saved = () => JSON.parse(localStorage.getItem('iop.plan.v1.p1.custom')!).enemies
const stage = (id: string) => within(screen.getByRole('article', { name: `Stage ${id}` }))
const popup = () => within(screen.getByRole('dialog', { name: /^Enemy for stage/ }))
const isOpen = () => screen.queryByRole('dialog', { name: /^Enemy for stage/ }) !== null
const enemy = (id: string) => stage(id).getByRole('button', { name: `Change the enemy of stage ${id}` })

async function openStages(mode: 'Custom' | null) {
  localStorage.setItem('iop.owned.v1', '{}')
  const user = userEvent.setup()
  render(<App />)
  if (mode) await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), mode)
  await user.click(screen.getByRole('tab', { name: '2 · Stages' }))
  return user
}

test('the real period has no enemy picker', async () => {
  await openStages(null)
  expect(screen.queryByRole('button', { name: /^Change the enemy/ })).toBeNull()
  expect(stage('3').getByRole('button', { name: 'Select stage 3' })).toBeInTheDocument()
})

test('normal stages open on Elite, elite and boss stages on Boss', async () => {
  const user = await openStages('Custom')
  for (const [id, tab] of [['1', 'Elite'], ['3', 'Boss'], ['12', 'Boss']]) {
    await user.click(enemy(id))
    expect(popup().getByRole('button', { name: tab })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Escape}')
  }
  await user.click(enemy('3'))
  expect(popup().getByRole('button', { name: 'Argenti' })).toHaveAttribute('aria-pressed', 'true')
})

test('picking an enemy shows its short name everywhere and is saved; the official one or Reset takes it back', async () => {
  const user = await openStages('Custom')
  await user.click(enemy('3'))
  await user.type(popup().getByRole('searchbox', { name: 'Search enemies' }), 'giver')
  await user.click(popup().getByRole('button', { name: /^Nikador/ }))
  expect(isOpen()).toBe(true)
  expect(stage('3').getByText('Nikador')).toBeInTheDocument()
  expect(stage('3').getByLabelText('Weak to Ice, Lightning, Quantum')).toBeInTheDocument()
  expect(saved()).toEqual({ 3: 'nikador' })
  await user.clear(popup().getByRole('searchbox', { name: 'Search enemies' }))
  await user.click(popup().getByRole('button', { name: 'Argenti' }))
  expect(saved()).toBeUndefined()
  await user.click(popup().getByRole('button', { name: 'Doomsday Beast' }))
  expect(saved()).toEqual({ 3: 'doomsday-beast' })
  await user.click(popup().getByRole('button', { name: 'Reset' }))
  expect(saved()).toBeUndefined()
  expect(stage('3').getByText('Argenti')).toBeInTheDocument()
})

test('the weakness filter narrows the list, and says when nothing matches', async () => {
  const user = await openStages('Custom')
  await user.click(enemy('3'))
  const filter = within(popup().getByRole('group', { name: 'Show enemies weak to' }))
  await user.click(filter.getByRole('button', { name: 'Fire' }))
  expect(popup().queryByRole('button', { name: /^Nikador/ })).toBeNull()
  await user.click(filter.getByRole('button', { name: 'Fire' }))
  expect(popup().getByRole('button', { name: /^Nikador/ })).toBeInTheDocument()
  await user.type(popup().getByRole('searchbox', { name: 'Search enemies' }), 'zzz')
  expect(popup().getByText('No enemy matches.')).toBeInTheDocument()
})

test('the "?" enemy takes a typed name and optional weaknesses, and stays open while typing', async () => {
  const user = await openStages('Custom')
  await user.click(enemy('1'))
  await user.click(popup().getByRole('button', { name: 'Not in the list? Type a name' }))
  expect(stage('1').getByText('Unknown enemy')).toBeInTheDocument()
  const name = popup().getByRole('textbox', { name: 'Name' })
  expect(name).toHaveFocus()
  // A phone's keyboard scrolls and resizes the page.
  fireEvent.scroll(document)
  fireEvent(window, new Event('resize'))
  await user.keyboard('New boss')
  expect(stage('1').getByText('New boss')).toBeInTheDocument()
  expect(stage('1').queryByLabelText(/^Weak to/)).toBeNull()
  await user.click(within(popup().getByRole('group', { name: 'Its weaknesses' })).getByRole('button', { name: 'Ice' }))
  expect(stage('1').getByLabelText('Weak to Ice')).toBeInTheDocument()
  expect(saved()).toEqual({ 1: { name: 'New boss', weaknesses: ['Ice'] } })
})

test('the picker never opens the team picker underneath', async () => {
  const user = await openStages('Custom')
  await user.click(enemy('3'))
  await user.click(popup().getByRole('button', { name: /^Nikador/ }))
  expect(screen.queryByText(/^Choose a team for/)).toBeNull()
})

test('"Reset enemies" shows only after a change, asks first, and keeps the bans', async () => {
  const user = await openStages('Custom')
  const edit = () => screen.getByRole('button', { name: /^Edit bans/ })
  await user.click(edit())
  expect(screen.queryByRole('button', { name: 'Reset enemies' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Fire' }))
  await user.click(enemy('3'))
  await user.click(popup().getByRole('button', { name: /^Nikador/ }))
  await user.click(edit())
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await user.click(screen.getByRole('button', { name: 'Reset enemies' }))
  expect(saved()).toEqual({ 3: 'nikador' })
  ask.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Reset enemies' }))
  expect(saved()).toBeUndefined()
  expect(JSON.parse(localStorage.getItem('iop.plan.v1.p1.custom')!).bans.elements).toEqual(['Fire'])
  ask.mockRestore()
})

test('Overview shows the custom enemy; the real period keeps its own', async () => {
  const user = await openStages('Custom')
  await user.click(enemy('12'))
  await user.click(popup().getByRole('button', { name: /^Nikador/ }))
  await user.click(screen.getByRole('tab', { name: '3 · Overview' }))
  expect(within(screen.getByRole('tabpanel')).getByText('Nikador')).toBeInTheDocument()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'p1')
  expect(within(screen.getByRole('tabpanel')).queryByText('Nikador')).toBeNull()
  expect(within(screen.getByRole('tabpanel')).getByText('Dark SAM')).toBeInTheDocument()
})

test('Roster: the enemy row opens the same picker in Custom; in the real period it only shows the card', async () => {
  const user = await openStages(null)
  await user.click(screen.getByRole('tab', { name: /^1 · Roster/ }))
  const row = () => within(screen.getByRole('list', { name: 'Enemies by stage' }))
  await user.click(row().getByRole('button', { name: 'Stage 3: Argenti, elite' }))
  expect(isOpen()).toBe(false)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom')
  await user.click(row().getByRole('button', { name: 'Change the enemy of stage 3: Argenti, elite' }))
  expect(popup().getByLabelText('Weak to Physical, Fire, Ice')).toBeInTheDocument() // phones have no hover card here
  await user.click(popup().getByRole('button', { name: /^Nikador/ }))
  expect(saved()).toEqual({ 3: 'nikador' })
  expect(row().getByRole('button', { name: 'Change the enemy of stage 3: Nikador, elite' })).toBeInTheDocument()
  await user.click(popup().getByRole('button', { name: 'Argenti' }))
  expect(saved()).toBeUndefined()
})

test('tips: an info button next to CUSTOM, and the enemy card says it can be changed', async () => {
  const user = await openStages('Custom')
  expect(screen.getByRole('button', { name: 'What you can change' })).toHaveAccessibleDescription(/choose the Trial, Fortune and Fairwind characters\. Click any enemy on Roster or Stages/)
  await user.hover(enemy('3').firstElementChild!)
  expect(screen.getByText('Click to change')).toBeInTheDocument()
})

test('a visible line on Roster and Stages says enemies can be changed, only in Custom', async () => {
  const user = await openStages(null)
  expect(screen.queryByText('Tap an enemy to change it')).toBeNull()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom')
  expect(screen.getByText('Tap an enemy to change it')).toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: /^1 · Roster/ }))
  expect(screen.getByText('Tap an enemy to change it')).toBeInTheDocument()
})

test('choosing Custom says how it works and that the site adds no leaks', async () => {
  const user = userEvent.setup()
  localStorage.setItem('iop.owned.v1', '{}')
  render(<App />)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom')
  const box = screen.getByRole('dialog', { name: 'Edit custom bans' })
  expect(box).toHaveTextContent(/Tap any enemy on Roster or Stages to change it/)
  expect(box).toHaveTextContent(/doesn't add leaked beta enemies/)
})

test("a shared link opens in Custom with the sender's bans and enemies, and leaves your own alone", async () => {
  const p1 = periods.find(p => p.id === 'p1')!
  localStorage.setItem('iop.owned.v1', '{}')
  location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: { elements: ['Fire'], paths: [] }, enemies: { 3: 'nikador', 12: { name: 'Mystery boss', weaknesses: ['Ice'] } } }, null)}`
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByRole('combobox', { name: 'Challenge period' })).toHaveDisplayValue('Custom')
  await user.click(screen.getByRole('tab', { name: '2 · Stages' }))
  expect(stage('3').getByText('Nikador')).toBeInTheDocument()
  expect(stage('12').getByText('Mystery boss')).toBeInTheDocument()
  expect(stage('5').getByText('Memory Zone Meme')).toBeInTheDocument()
  expect(localStorage.getItem('iop.plan.v1.p1.custom')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Save as my plan' }))
  expect(saved()).toEqual({ 3: 'nikador', 12: { name: 'Mystery boss', weaknesses: ['Ice'] } })
})
