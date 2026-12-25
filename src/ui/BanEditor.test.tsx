import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../data/periods'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
import App from './App'

// Only an upcoming character has Finality here, whatever the real data says after a patch day.
vi.mock('../data/catalog', async original => {
  const real = await original<typeof import('../data/catalog')>()
  const others = real.allCharacters.filter(c => c.path !== 'Finality')
  return { ...real, allCharacters: [...others, { ...others[0], id: 'pre-new', name: 'Newcomer', path: 'Finality', preview: '9.9' }] }
})

const CUSTOM = 'iop.plan.v1.p1.custom'
const header = () => within(screen.getByRole('banner'))
const popup = () => within(screen.getByRole('dialog', { name: 'Edit custom bans' }))
const isOpen = () => screen.queryByRole('dialog', { name: 'Edit custom bans' }) !== null
const savedCustom = () => JSON.parse(localStorage.getItem(CUSTOM)!)

async function openCustom() {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0, '1310': 2 }))
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster: ['1005', '1310'], friend: null, slots: {}, route: {}, notes: {} }))
  const user = userEvent.setup()
  render(<App />)
  expect(header().queryByRole('button', { name: /^Edit bans/ })).toBeNull()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom bans')
  return user
}
async function openEditor() {
  const user = await openCustom()
  expect(isOpen()).toBe(true) // choosing Custom bans opens it
  return user
}

test('Custom bans shows its badge, the period bans and an Edit button', async () => {
  await openCustom()
  expect(header().getByText('CUSTOM')).toBeInTheDocument()
  expect(header().getByText('Imaginary', { selector: '.ban' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Challenge period' })).toHaveDisplayValue('Custom bans')
  expect(popup().getByText('Element')).toBeInTheDocument()
  expect(popup().getByText('Path')).toBeInTheDocument()
})

test('one element and one path: tapping another swaps, tapping again unbans, the pop-up stays open', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Fire' }))
  expect(popup().getByRole('button', { name: 'Fire' })).toHaveAttribute('aria-pressed', 'true')
  expect(popup().getByRole('button', { name: 'Imaginary' })).toHaveAttribute('aria-pressed', 'false')
  expect(savedCustom().bans).toEqual({ elements: ['Fire'], paths: ['The Hunt'] })
  await user.click(popup().getByRole('button', { name: 'Harmony' }))
  window.dispatchEvent(new Event('scroll'))
  expect(isOpen()).toBe(true)
  expect(savedCustom().bans).toEqual({ elements: ['Fire'], paths: ['Harmony'] })
  await user.click(popup().getByRole('button', { name: 'Fire' }))
  await user.click(popup().getByRole('button', { name: 'Harmony' }))
  expect(header().getByText('none')).toBeInTheDocument()
})

test('the pop-up says who ignores bans and leaves out paths nobody has yet', async () => {
  await openEditor()
  expect(popup().getByText(/^Trial and Fairwind characters ignore bans\. You can still add banned characters/)).toBeInTheDocument()
  expect(popup().queryByRole('button', { name: 'Finality' })).toBeNull()
})

test('Reset puts the period bans back and keeps the teams', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Fire' }))
  await user.click(popup().getByRole('button', { name: 'Reset to Period 1 bans' }))
  expect(savedCustom()).toMatchObject({ roster: ['1005', '1310'], bans: { elements: ['Imaginary'], paths: ['The Hunt'] } })
})

test('Copy from Period 1 asks first', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Fire' }))
  const other = { ...savedCustom(), roster: [], teams: undefined }
  expect(other.bans.elements).toContain('Fire')
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster: ['1005'], friend: null, slots: {}, route: {}, notes: {} }))
  await user.click(popup().getByRole('button', { name: 'Copy from Period 1' }))
  expect(savedCustom().roster).toEqual(['1005', '1310'])
  ask.mockReturnValue(true)
  await user.click(popup().getByRole('button', { name: 'Copy from Period 1' }))
  expect(savedCustom().roster).toEqual(['1005'])
  expect(savedCustom().bans.elements).toContain('Fire')
  ask.mockRestore()
})

test('Done, Esc and a click outside close it', async () => {
  const user = await openEditor()
  const edit = header().getByRole('button', { name: /^Edit bans/ })
  await user.click(popup().getByRole('button', { name: 'Done' }))
  expect(isOpen()).toBe(false)
  await user.click(edit)
  await user.keyboard('{Escape}')
  expect(isOpen()).toBe(false)
  expect(edit).toHaveFocus()
  await user.click(edit)
  await user.click(screen.getByText("Isee's Odyssey Planner"))
  expect(isOpen()).toBe(false)
})

test('the Overview is marked as custom', async () => {
  const user = await openCustom()
  await user.click(screen.getByRole('tab', { name: '3 · Overview' }))
  const panel = within(screen.getByRole('tabpanel'))
  expect(panel.getByText(/Isee's Odyssey · Custom bans/)).toBeInTheDocument()
  expect(panel.getByText('CUSTOM')).toBeInTheDocument()
  expect(panel.getByText('Banned: Imaginary, The Hunt')).toBeInTheDocument()
})

test('a shared custom plan can be edited but not copied over', async () => {
  location.hash = `#plan=${encodePlan({ ...emptyPlan(periods.find(p => p.id === 'p1')!), bans: { elements: [], paths: [] } }, null)}`
  const user = userEvent.setup()
  render(<App />)
  expect(isOpen()).toBe(false) // a link shows the plan first
  await user.click(header().getByRole('button', { name: /^Edit bans/ }))
  expect(popup().queryByRole('button', { name: 'Copy from Period 1' })).toBeNull()
  await user.click(popup().getByRole('button', { name: 'Wind' }))
  expect(popup().getByRole('button', { name: 'Wind' })).toHaveAttribute('aria-pressed', 'true')
  expect(localStorage.getItem(CUSTOM)).toBeNull()
})

test('a banned character stays in its team box and is marked there', async () => {
  const user = await openEditor()
  expect(screen.getByRole('button', { name: 'Team 1 spot 2: Firefly' })).not.toHaveClass('dimmed')
  await user.click(popup().getByRole('button', { name: 'Fire' }))
  const spot = screen.getByRole('button', { name: 'Team 1 spot 2: Firefly · Fire is banned' })
  expect(spot).toHaveClass('dimmed')
  expect(within(spot).getByText('!')).toBeInTheDocument()
})

test('banned characters are greyed out on Stages and Overview too', async () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0, '1310': 2 }))
  const plan = { v: 1, periodId: 'p1', difficulty: '4', roster: ['1005', '1310'], friend: null, slots: {}, route: {}, notes: {}, stageTeams: { '1': 0 } }
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify(plan))
  localStorage.setItem(CUSTOM, JSON.stringify({ ...plan, bans: { elements: ['Fire'], paths: [] } }))
  const user = userEvent.setup()
  render(<App />)
  const greyed = () => [...screen.getByRole('tabpanel').querySelectorAll('.portrait.dimmed img')].map(i => i.getAttribute('src'))
  const firefly = '/icons/characters/1310.png'

  await user.click(screen.getByRole('tab', { name: '2 · Stages' }))
  expect(greyed()).toEqual([])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'Custom bans')
  expect(greyed()).toEqual([firefly, firefly]) // the pool row and stage 1
  await user.click(screen.getByRole('tab', { name: '3 · Overview' }))
  expect(greyed()).toEqual([firefly])
})

test('the pop-up opens every time Custom bans is chosen', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Done' }))
  const picker = screen.getByRole('combobox', { name: 'Challenge period' })
  await user.selectOptions(picker, 'Period 1')
  expect(isOpen()).toBe(false)
  await user.selectOptions(picker, 'Custom bans')
  expect(isOpen()).toBe(true)
})

test('the banned element and path are the button; there is no separate Edit button', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Done' }))
  expect(header().queryByText('Edit')).toBeNull()
  await user.click(header().getByText('The Hunt', { selector: '.ban' }))
  expect(isOpen()).toBe(true)
  await user.click(header().getByText('Imaginary', { selector: '.ban' }))
  expect(isOpen()).toBe(false)
})

test('with nothing banned, "none" still opens the pop-up', async () => {
  const user = await openEditor()
  await user.click(popup().getByRole('button', { name: 'Imaginary' }))
  await user.click(popup().getByRole('button', { name: 'The Hunt' }))
  await user.click(popup().getByRole('button', { name: 'Done' }))
  await user.click(header().getByText('none'))
  expect(isOpen()).toBe(true)
})

describe('adding banned characters', () => {
  // Seele is The Hunt, which Period 1 bans.
  const setup = async () => {
    localStorage.setItem('iop.owned.v1', JSON.stringify({ '1102': 1 }))
    const user = userEvent.setup()
    render(<App />)
    const mode = (name: string) => user.selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), name)
    const seele = () => screen.getAllByRole('button', { name: /^Seele · Quantum · The Hunt/ })[0]
    return { user, mode, seele }
  }

  test('works in Custom bans, where they stay marked; the real period still blocks them', async () => {
    const { user, mode, seele } = await setup()
    await user.click(seele())
    expect(screen.getByText('The Hunt is banned')).toBeInTheDocument() // the toast
    expect(screen.queryByRole('button', { name: /^Team 1 spot 1: Seele/ })).toBeNull()
    await mode('Custom bans')
    await user.click(seele())
    expect(screen.getByRole('button', { name: 'Team 1 spot 1: Seele · The Hunt is banned' })).toHaveClass('dimmed')
    expect(savedCustom().roster).toEqual(['1102'])
    await mode('Period 1')
    expect(screen.queryByRole('button', { name: /^Team 1 spot 1: Seele/ })).toBeNull()
  })

  test('a banned friend pick works in Custom bans too', async () => {
    const { user, mode } = await setup()
    await mode('Custom bans')
    await user.click(popup().getByRole('button', { name: 'Done' }))
    await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
    await user.click(screen.getAllByRole('button', { name: /^Seele · Quantum · The Hunt/ })[0])
    expect(savedCustom().friend).toBe('1102')
    expect(screen.getByRole('img', { name: 'Seele · Quantum · The Hunt · The Hunt is banned' })).toHaveClass('dimmed')
  })
})
