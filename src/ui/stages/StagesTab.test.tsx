import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Period } from '../../data/types'
import type { Plan } from '../../plan/plan'
import { findProblems } from '../../rules/problems'
import { fx, fxIds, fxPlan, withStages } from '../../test/fixtures'
import { Harness, ownedOf } from '../../test/harness'
import type { Active, Over } from '@dnd-kit/core'
import { stageDragNames } from './dnd'
import StagesTab from './StagesTab'

function setup(initial: Plan = fxPlan({ roster: ['kafka', 'ff', ...fxIds(4)] }), period: Period = fx.period) {
  render(
    <Harness owned={ownedOf(['kafka', 'ff', ...fxIds(4)])} initial={initial}>
      {api => <StagesTab period={period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
    </Harness>,
  )
  return userEvent.setup()
}
const pool = () => within(screen.getByRole('region', { name: 'Roster pool' }))
const poolPortrait = (id: string) => pool().getByRole('img', { name: new RegExp(`^${id}-name`) })
const slot = (stage: string, i: number) => screen.getByRole('img', { name: new RegExp(`^Stage ${stage} slot ${i + 1}\\b`) })
const card = (stage: string) => document.getElementById(`stage-${stage}`)!
const selectStage = (stage: string) => screen.getByRole('button', { name: `Select stage ${stage}` })

test('route switch dims and recounts', async () => {
  const user = setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0, '2': 0, '7B': 0 }))
  expect(card('7B')).toHaveClass('off')
  await user.click(selectStage('7B'))
  expect(card('7A')).toHaveClass('off')
  expect(card('7B')).not.toHaveClass('off')
  expect(poolPortrait('kafka').querySelector('.b-n')).toHaveTextContent('-1')
  expect(poolPortrait('kafka')).toHaveAccessibleName(/Used 3 times \(max 2\)/)
})
describe('the problem button', () => {
  const showProblem = async (initial: Plan, owned: string[]) => {
    const scrolled: Element[] = []
    Element.prototype.scrollIntoView = function () { scrolled.push(this) }
    render(
      <Harness initial={initial}>
        {api => <StagesTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} problems={findProblems(api.plan, fx.period, fx.catalog, new Set(owned))} />}
      </Harness>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: /problem/ }))
    return scrolled
  }
  afterEach(() => { delete (Element.prototype as Partial<Element>).scrollIntoView })

  test('goes to the first played stage with a problem, not to the pool, an unowned character or the other route', async () => {
    const ids = fxIds(8)
    // Team 2 (stage 1) is only not owned. Team 1 is used 3 times; 7A is off the route.
    const plan = { ...withStages(fxPlan({ roster: ids }), { '1': 1, '7A': 0, '8': 0, '9': 0, '10': 0 }), route: { '7': '7B' } }
    const [hit, ...more] = await showProblem(plan, ids.slice(0, 4))
    expect(hit.closest('.stage')?.id).toBe('stage-8')
    expect(more).toEqual([])
  })
  test('opens the pool when the character is on no stage', async () => {
    const [hit] = await showProblem(fxPlan({ roster: ['kafka', 'danheng'] }), ['danheng'])
    expect(hit).toHaveAccessibleName(/^danheng-name/)
    expect(screen.getByRole('region', { name: 'Roster pool' })).toHaveClass('open')
  })
})
test('status strip', () => {
  setup(withStages(fxPlan({ roster: fxIds(5) }), { '1': 0 }))
  expect(screen.getByText('Stages filled 1/12')).toBeInTheDocument()
  expect(screen.getByText('Empty slots 44')).toBeInTheDocument()
  expect(screen.getByText('Unused roster 1')).toBeInTheDocument()
})
test('notes are saved and capped', async () => {
  const user = setup()
  const input = screen.getByRole('textbox', { name: 'Note for stage 1' })
  await user.type(input, 'needs E1')
  expect(input).toHaveValue('needs E1')
  expect(input).toHaveAttribute('maxLength', '60')
})

test('missing enemy data falls back', () => {
  const stages = fx.period.difficulties['4'].stages.map(s => (s.id === '3' ? { ...s, enemy: { name: 'Argenti', weaknesses: ['Fire' as const] } } : s))
  setup(undefined, { ...fx.period, difficulties: { '4': { ...fx.period.difficulties['4'], stages } } })
  expect(within(card('1')).getByText('Normal wave')).toBeInTheDocument()
  expect(card('1').querySelector('.wk')).toBeNull()
  expect(within(card('3')).getByText('Argenti')).toBeInTheDocument()
  expect(card('3').querySelectorAll('.wk img')).toHaveLength(1)
})

test("normal waves show the game's enemy emblem on the card and the route map", () => {
  setup()
  expect(card('1').querySelector('.foe img')).toHaveAttribute('src', '/icons/normal-wave.png')
  expect(screen.getByRole('button', { name: 'Go to stage 1' }).querySelector('img')).toHaveAttribute('src', '/icons/normal-wave.png')
})

test('clicking anywhere on the other route card switches to it and selects it', async () => {
  const user = setup()
  await user.click(card('7B').querySelector('.slots')!)
  expect(card('7B')).not.toHaveClass('off')
  expect(card('7A')).toHaveClass('off')
})

test('not-owned is counted apart from problems', () => {
  render(
    <Harness owned={{}} initial={withStages(fxPlan({ roster: ['kafka'] }), { '1': 0 })}>
      {api => <StagesTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api}
        problems={[{ kind: 'notOwned', charId: 'kafka', message: "You don't own this character" }]} />}
    </Harness>,
  )
  expect(screen.getByText('1 not owned by you')).toBeInTheDocument()
  expect(screen.queryByText(/problem/)).toBeNull()
})
test('characters with no uses left stay recognisable (lighter dim than banned)', () => {
  setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0, '2': 0 }))
  const p = poolPortrait('kafka').querySelector('.portrait')!
  expect(p).toHaveClass('used-up')
  expect(p).not.toHaveClass('dimmed')
})
test('Clear stages asks first, then empties every stage', async () => {
  const user = setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0, '2': 0 }))
  const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await user.click(screen.getByRole('button', { name: 'Clear stages' }))
  expect(card('1').querySelector('.slot .portrait')).not.toBeNull()
  await user.click(screen.getByRole('button', { name: 'Clear stages' }))
  expect(ask).toHaveBeenCalledTimes(2)
  expect(card('1').querySelector('.slot .portrait')).toBeNull()
  expect(card('2').querySelector('.slot .portrait')).toBeNull()
  ask.mockRestore()
})
test('filled stages show a team drag handle', () => {
  setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0 }))
  expect(within(card('1')).getByRole('button', { name: "Drag stage 1's team to another stage" })).toBeInTheDocument()
  expect(within(card('2')).queryByRole('button', { name: /team to another stage/ })).toBeNull()
})
test('a filled stage shows its team name, and × clears the stage', async () => {
  const user = setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0 }))
  expect(within(card('1')).getByText('Team 1')).toBeInTheDocument()
  expect(within(card('2')).queryByText('Team 1')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Clear stage 1' }))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
  expect(within(card('1')).queryByText('Team 1')).toBeNull()
})
test('a renamed team shows its name on the stage card', () => {
  setup(withStages(fxPlan({ roster: ['kafka'], teamNames: ['Boss DPS'] }), { '1': 0 }))
  expect(within(card('1')).getByText('Boss DPS')).toBeInTheDocument()
})
test('a stage shows its team note above the stage note, read-only; stages without that team do not', () => {
  setup(withStages(fxPlan({ roster: ['kafka'], teamNotes: ['Ult Ruan Mei first'] }), { '1': 0, '2': 0 }))
  for (const s of ['1', '2']) {
    const tn = within(card(s)).getByText('Ult Ruan Mei first')
    expect(tn.closest('[title]')).toHaveAttribute('title', 'Team note: edit it on the Roster tab')
  }
  expect(within(card('3')).queryByText('Ult Ruan Mei first')).toBeNull()
  expect(within(card('1')).getByRole('textbox', { name: 'Note for stage 1' })).toHaveValue('')
})
test('a team note of only spaces shows nothing on the stage card', () => {
  setup(withStages(fxPlan({ roster: ['kafka'], teamNotes: ['   '] }), { '1': 0 }))
  expect(within(card('1')).queryByText('Team', { selector: '.tag' })).toBeNull()
})
test('clicking a placed character or a pool character changes nothing', async () => {
  const user = setup(withStages(fxPlan({ roster: ['kafka', 'ff'] }), { '1': 0 }))
  await user.click(slot('1', 0))
  await user.click(poolPortrait('ff'))
  await user.click(selectStage('2'))
  expect(slot('1', 0)).toHaveAccessibleName(/kafka-name/)
  expect(slot('2', 0)).toHaveAccessibleName(/empty/)
})
test('an over-used character shows the warning on every stage it is on', () => {
  setup(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0, '2': 0, '3': 0 }))
  for (const s of ['1', '2', '3']) expect(slot(s, 0)).toHaveAccessibleName(/Used 3 times \(max 2\)/)
})
test('pool shows team rows', () => {
  setup(fxPlan({ roster: ['kafka', 'ff'] }))
  expect(within(pool().getByRole('group', { name: 'Team 1' })).getByRole('img', { name: /^kafka-name/ })).toBeInTheDocument()
})
test('tap a team, then tap a stage card, places it', async () => {
  const user = setup(fxPlan({ roster: ['kafka', 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('3'))
  expect(slot('3', 0)).toHaveAccessibleName(/^Stage 3 slot 1: kafka-name/)
  expect(screen.getByText('Placed Team 1 on Stage 3')).toBeInTheDocument()
})
test('tap a team, then tap a filled slot, places the team there', async () => {
  const user = setup(withStages(fxPlan({ roster: fxIds(5) }), { '2': 1 }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(slot('2', 0))
  expect(slot('2', 0)).toHaveAccessibleName(/^Stage 2 slot 1: c01-name/)
})
test('a placed team fills in with a stagger', async () => {
  const user = setup(fxPlan({ roster: ['kafka', 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('5'))
  expect(slot('5', 1).closest('.slot')).toHaveClass('team-in')
  expect((slot('5', 1).closest('.slot') as HTMLElement).style.getPropertyValue('--i')).toBe('1')
})

test('elite and boss stages have a type tag; a plain "Normal wave" does not repeat it', () => {
  setup()
  expect(card('1').querySelector('.tag')).toBeNull()
  expect(card('3').querySelector('.tag')).toHaveTextContent(/^Elite$/)
})
test('each team in the pool shows its name, so it can be matched to the name on a stage', () => {
  setup()
  expect(pool().getByText('Team 1')).toBeInTheDocument()
  expect(pool().getByText('Team 6')).toBeInTheDocument()
})
test('the place-team grip sits at the right end of its team row', () => {
  setup()
  const row = pool().getByRole('group', { name: 'Team 1' })
  expect(row.lastElementChild).toBe(within(row).getByRole('button', { name: 'Place team 1' }))
})
test('dragging from a team\'s portraits (not only the grip) picks up the whole team', async () => {
  setup()
  const face = poolPortrait('kafka')
  fireEvent.pointerDown(face, { isPrimary: true, button: 0, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(document, { isPrimary: true, clientX: 40, clientY: 10 })
  expect(document.querySelector('.team-overlay')).not.toBeNull()
  fireEvent.pointerUp(document, { isPrimary: true, clientX: 40, clientY: 10 })
  await new Promise(r => setTimeout(r, 80)) // the drag library blocks clicks for ~50ms after a drop
})
const teamRow = (n: number) => pool().getByRole('group', { name: `Team ${n}` })
test('tapping an empty stage opens the pool as a picker; tapping a team row places it and closes the picker', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  expect(pool().getByText('Choose a team for Stage 1')).toBeInTheDocument()
  expect(card('1')).toHaveClass('picking')
  await user.click(teamRow(2))
  expect(slot('1', 0)).toHaveAccessibleName(/c03-name/)
  expect(pool().queryByText(/Choose a team/)).toBeNull()
  expect(card('1')).not.toHaveClass('picking')
})
test('tapping an empty slot also opens the picker', async () => {
  const user = setup()
  await user.click(slot('2', 0))
  expect(pool().getByText('Choose a team for Stage 2')).toBeInTheDocument()
})
test('on a filled stage the picker marks the current team; picking another replaces it', async () => {
  const user = setup(withStages(fxPlan({ roster: ['kafka', 'ff', ...fxIds(4)] }), { '1': 0 }))
  await user.click(selectStage('1'))
  expect(within(teamRow(1)).getByText('On this stage')).toBeInTheDocument()
  await user.click(teamRow(2))
  expect(slot('1', 0)).toHaveAccessibleName(/c03-name/)
})
test('Cancel or Escape closes the picker without placing anything', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  await user.click(pool().getByRole('button', { name: 'Cancel' }))
  expect(pool().queryByText(/Choose a team/)).toBeNull()
  await user.click(selectStage('1'))
  await user.keyboard('{Escape}')
  expect(pool().queryByText(/Choose a team/)).toBeNull()
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
})
test('an empty team row cannot be picked', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  await user.click(teamRow(3))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
  expect(pool().getByText('Choose a team for Stage 1')).toBeInTheDocument()
})

// ---------- trading one character between two stages ----------
const twoTeams = () => withStages(fxPlan({ roster: fxIds(8) }), { '1': 0, '2': 0, '3': 1 })
/** Drags with the mouse; jsdom has no layout, so each slot gets a made-up box to land on. */
async function dragSlot(from: HTMLElement, to: HTMLElement, pointerType = 'mouse', drawer?: DOMRect) {
  const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (drawer && this.classList.contains('pool')) return drawer
    const all = [...document.querySelectorAll('.slot')]
    const i = all.findIndex(s => s === this || s.firstElementChild === this)
    return i === -1 ? new DOMRect(0, -500, 10, 10) : new DOMRect((i % 4) * 100, Math.floor(i / 4) * 100, 50, 50)
  })
  const mid = (el: HTMLElement) => { const r = (el.closest<HTMLElement>('.slot') ?? el).getBoundingClientRect(); return { clientX: r.x + 25, clientY: r.y + 25 } }
  const a = mid(from), b = mid(to)
  fireEvent.pointerDown(from, { isPrimary: true, button: 0, pointerType, ...a })
  fireEvent.pointerMove(document, { isPrimary: true, clientX: a.clientX + 10, clientY: a.clientY })
  await act(() => new Promise(r => setTimeout(r, 20)))
  fireEvent.pointerMove(document, { isPrimary: true, ...b })
  await act(() => new Promise(r => setTimeout(r, 20)))
  const lifted = document.querySelector('.drag-overlay') !== null
  fireEvent.pointerUp(document, { isPrimary: true, ...b })
  await act(() => new Promise(r => setTimeout(r, 80)))
  spy.mockRestore()
  return lifted
}

test('dragging a character onto one on another stage trades them on those two stages only', async () => {
  setup(twoTeams())
  await dragSlot(slot('3', 2), slot('1', 1))
  expect(slot('1', 1)).toHaveAccessibleName(/c07-name.*in for c02-name/)
  expect(slot('3', 2)).toHaveAccessibleName(/c02-name.*in for c07-name/)
  expect(slot('2', 1)).toHaveAccessibleName(/: c02-name$/)
  expect(slot('1', 1).closest('.slot')).toHaveClass('swapped')
  expect(slot('1', 0).closest('.slot')).not.toHaveClass('swapped')
  expect(within(card('1')).getByText('edited')).toBeInTheDocument()
  expect(within(card('2')).queryByText('edited')).toBeNull()
  expect(screen.getByText('Swapped c07-name and c02-name on stages 3 and 1')).toBeInTheDocument()
})
test('Reset puts the team back on that stage and goes away', async () => {
  const user = setup(twoTeams())
  await dragSlot(slot('3', 2), slot('1', 1))
  await user.click(screen.getByRole('button', { name: 'Reset stage 1 to Team 1' }))
  expect(slot('1', 1)).toHaveAccessibleName(/: c02-name/)
  expect(screen.queryByRole('button', { name: 'Reset stage 1 to Team 1' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Reset stage 3 to Team 2' })).toBeInTheDocument()
  expect(pool().queryByText(/Choose a team/)).toBeNull()
})
test('a trade that cannot happen says why and changes nothing', async () => {
  setup(twoTeams())
  await dragSlot(slot('1', 0), slot('2', 1))
  expect(screen.getByText('c01-name is already on stage 2')).toBeInTheDocument()
  await dragSlot(slot('1', 0), slot('4', 0))
  expect(screen.getByText('Put a team on stage 4 first')).toBeInTheDocument()
  expect(screen.queryByText('edited')).toBeNull()
})
test('dropping a character back on their own stage does nothing', async () => {
  setup(twoTeams())
  await dragSlot(slot('1', 0), slot('1', 1))
  expect(slot('1', 0)).toHaveAccessibleName(/c01-name/)
  expect(screen.queryByText('edited')).toBeNull()
})
test('a quick touch swipe on a character does not lift it, so the page can scroll', async () => {
  setup(twoTeams())
  expect(await dragSlot(slot('3', 2), slot('1', 1), 'touch')).toBe(false)
  expect(screen.queryByText('edited')).toBeNull()
})
test('after a trade, dragging in the team list still places the whole, unchanged team', async () => {
  const user = setup(twoTeams())
  await dragSlot(slot('3', 2), slot('1', 1))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('4'))
  fxIds(4).forEach((id, i) => expect(slot('4', i)).toHaveAccessibleName(new RegExp(`: ${id}-name`)))
  expect(within(card('4')).queryByText('edited')).toBeNull()
})
test('tapping a filled slot still opens the team picker', async () => {
  const user = setup(twoTeams())
  await user.click(slot('1', 1))
  expect(pool().getByText('Choose a team for Stage 1')).toBeInTheDocument()
})

describe('choosing a team by keyboard', () => {
  test('Enter on a stage moves focus to the teams, Enter there places the team, focus returns to the stage', async () => {
    const user = setup()
    selectStage('3').focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Place team 1' })).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(within(card('3')).getByText('Team 2')).toBeInTheDocument()
    expect(selectStage('3')).toHaveFocus()
  })
  test('Space also places while the picker is open', async () => {
    const user = setup()
    selectStage('3').focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(within(card('3')).getByText('Team 1')).toBeInTheDocument()
  })
  test('Escape closes the picker and returns to the stage', async () => {
    const user = setup()
    selectStage('3').focus()
    await user.keyboard('{Enter}{Escape}')
    expect(screen.queryByText('Choose a team for Stage 3')).toBeNull()
    expect(selectStage('3')).toHaveFocus()
  })
  test('team first: Enter selects the team, then a stage takes it', async () => {
    const user = setup()
    const team = screen.getByRole('button', { name: 'Place team 1' })
    team.focus()
    await user.keyboard('{Enter}')
    expect(team).toHaveAttribute('aria-pressed', 'true')
    selectStage('5').focus()
    await user.keyboard('{Enter}')
    expect(within(card('5')).getByText('Team 1')).toBeInTheDocument()
  })
})

test('the how-to tip sits behind an info button and explains swapping', () => {
  setup()
  const tip = document.getElementById('stages-tip')!
  expect(screen.getByRole('button', { name: 'How to fill stages' })).toHaveAttribute('aria-describedby', tip.id)
  expect(tip).toHaveTextContent(/swap one character/i)
})

describe('what a screen reader hears while dragging', () => {
  const heard = () => document.querySelector('[id^=DndLiveRegion]')?.textContent
  test('a team from the pool, picked up by keyboard', async () => {
    const user = setup(twoTeams())
    screen.getByRole('button', { name: 'Place team 1' }).focus()
    await user.keyboard(' ')
    await vi.waitFor(() => expect(heard()).toMatch(/^(Picked up Team 1\.|Team 1 is )/))
    await user.keyboard('{Escape}')
    await vi.waitFor(() => expect(heard()).toBe('Cancelled. Team 1 was not moved.'))
  })
  test('names, stages and who is there, never ids', () => {
    const plan = withStages(twoTeams(), { '1': 0 })
    const at = (id: string) => ({ id }) as Over
    const drag = (current: object) => ({ data: { current } }) as unknown as Active
    const say = stageDragNames(plan, fx.catalog)
    const char = drag({ char: { stageId: '1', slot: 0 } })
    expect(say.what(char)).toBe('c01-name from stage 1')
    expect(say.what(drag({ team: '1' }))).toBe("stage 1's team")
    expect(say.what(drag({ poolTeam: 1 }))).toBe('Team 2')
    expect(say.where(at('slot:1:1'), char)).toBe('stage 1 slot 2, c02-name')
    expect(say.where(at('slot:4:1'), char)).toBe('stage 4 slot 2, empty')
    expect(say.where(at('slot:1:1'), drag({ poolTeam: 1 }))).toBe('stage 1, Team 1')
    expect(say.where(at('stage-drop:4'), drag({ poolTeam: 1 }))).toBe('stage 4, empty')
    expect(say.where(at('pool'), drag({ team: '1' }))).toBe('the team list')
    const extra = drag({ extra: 'kafka' })
    expect(say.what(extra)).toBe('kafka-name')
    expect(say.where(at('slot:1:1'), extra)).toBe('stage 1 slot 2, c02-name')
  })
})

describe('extras', () => {
  /** Team 1 on stages 1 and 2; c25 and c26 in the extras. */
  const withExtras = () => {
    const p = fxPlan({ roster: fxIds(24) })
    return withStages({ ...p, roster: [...p.roster, 'c25', 'c26'], teams: [...p.teams, ['c25', 'c26', null, null], [null, null, null, null]] }, { '1': 0, '2': 0 })
  }
  const extra = (id: string) => pool().getByRole('button', { name: `Use ${id}-name on a stage` })

  test('sit under the six teams, and are away while choosing a team for a stage', async () => {
    const user = setup(withExtras())
    expect(pool().getAllByRole('group', { name: /^Team \d$/ })).toHaveLength(6)
    expect(within(pool().getByRole('group', { name: 'Extras' })).getAllByRole('button')).toHaveLength(2)
    await user.click(selectStage('3'))
    expect(pool().queryByRole('group', { name: 'Extras' })).toBeNull()
  })
  test('no row without extras', () => {
    setup()
    expect(pool().queryByRole('group', { name: 'Extras' })).toBeNull()
  })
  test('tap an extra, then a character: they stand in on that stage only', async () => {
    const user = setup(withExtras())
    await user.click(extra('c25'))
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Tap the character c25-name should replace')).toBeInTheDocument()
    await user.click(slot('1', 0))
    expect(slot('1', 0)).toHaveAccessibleName(/c25-name.*in for c01-name/)
    expect(slot('2', 0)).toHaveAccessibleName(/: c01-name$/)
    expect(within(card('1')).getByText('edited')).toBeInTheDocument()
    expect(screen.getByText('c25-name stands in for c01-name on stage 1')).toBeInTheDocument()
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'false')
  })
  test('dragging an extra onto a character does the same', async () => {
    setup(withExtras())
    expect(await dragSlot(extra('c26'), slot('2', 3))).toBe(true)
    expect(slot('2', 3)).toHaveAccessibleName(/c26-name.*in for c04-name/)
    expect(slot('1', 3)).toHaveAccessibleName(/: c04-name$/)
  })
  test('an extra let go over the open drawer does not land on the stage hidden behind it', async () => {
    setup(withExtras())
    const at = slot('2', 3)
    expect(await dragSlot(extra('c26'), at, 'mouse', new DOMRect(0, 0, 1000, 5000))).toBe(true)
    expect(at).toHaveAccessibleName(/: c04-name$/)
    expect(screen.queryByText('edited')).toBeNull()
  })
  test('an extra can fill an empty place of a placed team', async () => {
    const p = withExtras()
    const user = setup(withStages({ ...p, roster: p.roster.filter(id => id !== 'c04'), teams: [['c01', 'c02', 'c03', null], ...p.teams.slice(1)] }, { '1': 0 }))
    await user.click(extra('c25'))
    await user.click(slot('1', 3))
    expect(slot('1', 3)).toHaveAccessibleName(/c25-name/)
    expect(screen.getByText('c25-name joins stage 1')).toBeInTheDocument()
  })
  test('a stage without a team says why, and the extra stays selected until Escape', async () => {
    const user = setup(withExtras())
    await user.click(extra('c25'))
    await user.click(slot('3', 0))
    expect(screen.getByText('Put a team on stage 3 first')).toBeInTheDocument()
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{Escape}')
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'false')
  })
  test('tapping a stage card with an extra selected does not open the team picker', async () => {
    const user = setup(withExtras())
    await user.click(extra('c25'))
    await user.click(selectStage('3'))
    expect(screen.getByText('Put a team on stage 3 first')).toBeInTheDocument()
    await user.click(selectStage('1'))
    expect(pool().queryByText(/Choose a team/)).toBeNull()
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'true')
  })
  test('selecting a team lets go of the extra, and the other way round', async () => {
    const user = setup(withExtras())
    const team = screen.getByRole('button', { name: 'Place team 1' })
    await user.click(extra('c25'))
    await user.click(team)
    expect(extra('c25')).toHaveAttribute('aria-pressed', 'false')
    await user.click(extra('c25'))
    expect(team).toHaveAttribute('aria-pressed', 'false')
  })
})
