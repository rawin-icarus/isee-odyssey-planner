import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fx, fxIds, fxPlan } from '../test/fixtures'
import { Harness, ownedOf } from '../test/harness'
import RosterTab from './RosterTab'

function setup(owned: string[], initial = fxPlan()) {
  render(
    <Harness owned={ownedOf(owned)} initial={initial}>
      {api => <RosterTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
    </Harness>,
  )
  return userEvent.setup()
}

test('click adds to roster and updates the counter', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: /^kafka-name/ }))
  expect(screen.getByText('1/24')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^kafka-name/ })).toHaveAttribute('aria-pressed', 'true')
})
test('banned shows reason', () => {
  setup(['danheng'])
  const el = screen.getByRole('button', { name: /^danheng-name/ })
  expect(el).toHaveAccessibleName(/Imaginary is banned/)
  expect(el).toHaveClass('dimmed')
})
test('full roster blocks 25th', async () => {
  const user = setup([...fxIds(25)], fxPlan({ roster: fxIds(24) }))
  await user.click(screen.getByRole('button', { name: /^c25-name/ }))
  expect(await screen.findByText('Roster full (24/24)', { selector: '.toast' })).toBeInTheDocument()
  expect(screen.getByText('24/24')).toBeInTheDocument()
})
test('friend picker rejects banned', async () => {
  const user = setup([])
  await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
  await user.click(screen.getByRole('button', { name: /^topaz-name/ }))
  expect(await screen.findByText('The Hunt is banned', { selector: '.toast' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^sw999-name/ }))
  expect(screen.getAllByText('F', { selector: '.b-f' }).length).toBeGreaterThan(0)
  expect(screen.getByText('1/24')).toBeInTheDocument()
})
test('roster members you do not own are shown, marked and removable', async () => {
  const user = setup(['danheng'], fxPlan({ roster: ['kafka', 'gone999'] }))
  const kafka = screen.getByRole('button', { name: /^kafka-name.*Not owned by you/ })
  expect(screen.getByRole('button', { name: /^Unknown character \(id gone999\)/ })).toBeInTheDocument()
  expect(screen.getByText('2/24')).toBeInTheDocument()
  await user.click(kafka)
  expect(screen.getByText('1/24')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^kafka-name/ })).toBeNull()
})

test('legend explains the markers', () => {
  setup(['kafka'])
  const legend = screen.getByRole('list', { name: 'What the markers mean' })
  for (const t of ['In your roster', 'Fortune (buffed)', 'Fairwind (ignores ban)', 'Trial character', 'Friend pick', 'Eidolon', 'Banned this period'])
    expect(legend).toHaveTextContent(t)
})
test("the friend's Eidolon is set on the friend in the team, like everyone else's", async () => {
  const user = setup([], fxPlan({ friend: 'kafka' }))
  expect(screen.queryByRole('combobox', { name: /Eidolon/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Set the Eidolon' }))
  await user.click(screen.getByRole('button', { name: 'E3' }))
  // In the team and on the picture in the Friend section.
  expect(screen.getAllByText('E3', { selector: '.b-e' })).toHaveLength(2)
})

test('tapping a character fills Team 1 and shows the team badge', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: /^kafka-name/ }))
  expect(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^kafka-name/ })).toHaveAccessibleName(/in team 1/)
})
test('selected team gets filled, then selection moves on', async () => {
  const user = setup(fxIds(5))
  await user.click(screen.getByRole('button', { name: 'Select team 3' }))
  for (const id of fxIds(5)) await user.click(screen.getByRole('button', { name: new RegExp(`^${id}-name`) }))
  expect(screen.getByRole('button', { name: 'Team 3 spot 4: c04-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Team 4 spot 1: c05-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Select team 4' })).toHaveAttribute('aria-pressed', 'true')
})
test('tapping a spot removes the character from the roster', async () => {
  const user = setup(['kafka'], fxPlan({ roster: ['kafka'] }))
  await user.click(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' }))
  expect(screen.getByRole('button', { name: 'Team 1 spot 1, empty' })).toBeInTheDocument()
  expect(screen.getByText('0/24')).toBeInTheDocument()
})
test('tapping the friend in a team removes the friend', async () => {
  const user = setup([], fxPlan({ friend: 'kafka' }))
  await user.click(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' }))
  expect(screen.getByRole('button', { name: 'Team 1 spot 1, empty' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Pick a friend character' })).toHaveTextContent('+ Pick friend')
})
test('friend goes into the selected team', async () => {
  const user = setup([])
  await user.click(screen.getByRole('button', { name: 'Select team 2' }))
  await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
  await user.click(screen.getByRole('button', { name: /^kafka-name/ }))
  expect(screen.getByRole('button', { name: 'Team 2 spot 1: kafka-name' })).toBeInTheDocument()
})
test('a full selected team names itself', async () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = fxIds(4)
  const user = setup([...fxIds(5)], fxPlan({ teams, roster: fxIds(4) }))
  await user.click(screen.getByRole('button', { name: 'Select team 1' }))
  await user.click(screen.getByRole('button', { name: /^c05-name/ }))
  expect(screen.getByText('Team 1 is full')).toBeInTheDocument()
})

test('clicking a team name lets you rename it; clearing it brings back the default', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: 'Rename team 2' }))
  const input = screen.getByRole('textbox', { name: 'Team 2 name' })
  expect(input).toHaveAttribute('maxLength', '20')
  await user.type(input, 'Boss DPS{Enter}')
  expect(screen.getByRole('button', { name: 'Rename team 2' })).toHaveTextContent('Boss DPS')
  await user.click(screen.getByRole('button', { name: 'Rename team 2' }))
  await user.clear(screen.getByRole('textbox', { name: 'Team 2 name' }))
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Rename team 2' })).toHaveTextContent('Team 2')
})
test('each team box has a note field beside the portraits; typing saves it, spaces and all', async () => {
  const user = setup(['kafka'])
  const note = screen.getByRole('textbox', { name: 'Team 2 note' })
  expect(note).toHaveAttribute('maxLength', '200')
  expect(note).toHaveAttribute('placeholder', 'add a team note…')
  await user.type(note, 'Ult Ruan Mei first')
  expect(note).toHaveValue('Ult Ruan Mei first')
})
test('a long team note gets smaller text past 60 characters and a counter from 160', async () => {
  const user = setup(['kafka'])
  const note = screen.getByRole('textbox', { name: 'Team 1 note' })
  await user.type(note, 'x'.repeat(60))
  expect(note).not.toHaveClass('long')
  expect(screen.queryByText(/\/200$/)).toBeNull()
  await user.type(note, 'x'.repeat(99))
  expect(note).toHaveClass('long')
  expect(screen.queryByText(/\/200$/)).toBeNull()
  await user.type(note, 'x'.repeat(8))
  expect(screen.getByText('167/200')).toBeInTheDocument()
})
test('clicking or typing in a team note does not select the team, and Enter adds no new line', async () => {
  const user = setup(['kafka'])
  const note = screen.getByRole('textbox', { name: 'Team 1 note' })
  await user.click(note)
  await user.type(note, 'a b{Enter}c')
  expect(note).toHaveValue('a bc')
  expect(screen.getByRole('button', { name: 'Select team 1' })).toHaveAttribute('aria-pressed', 'false')
})
test('without CSS field-sizing, the team note re-measures its height when the window is resized', () => {
  const supports = vi.spyOn(CSS, 'supports').mockReturnValue(false)
  setup(['kafka'], fxPlan({ teamNotes: ['Ult Ruan Mei first'] }))
  const note = screen.getByRole('textbox', { name: 'Team 1 note' })
  Object.defineProperty(note, 'scrollHeight', { configurable: true, value: 52 })
  window.dispatchEvent(new Event('resize'))
  expect(note.style.height).toBe('52px')
  supports.mockRestore()
})
test('Escape cancels a rename', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: 'Rename team 1' }))
  await user.type(screen.getByRole('textbox', { name: 'Team 1 name' }), 'Nope{Escape}')
  expect(screen.getByRole('button', { name: 'Rename team 1' })).toHaveTextContent('Team 1')
})

test('a trial character you own shows twice: the trial tile and your own tile', () => {
  setup(['robin', 'kafka'])
  const tiles = screen.getAllByRole('button', { name: /^robin-name/ })
  expect(tiles).toHaveLength(2)
  expect(tiles[0].querySelector('.b-t')).not.toBeNull()
  expect(tiles[1].querySelector('.b-t')).toBeNull()
})
test('a trial character you own is marked on the trial tile only', () => {
  setup(['robin', 'kafka'])
  const [trial, own] = screen.getAllByRole('button', { name: /^robin-name/ })
  expect(trial.querySelector('.b-own')).toHaveTextContent(/^Owned$/)
  expect(trial).toHaveAccessibleName(/You own this character/)
  expect(own.querySelector('.b-own')).toBeNull()
  expect(screen.getByRole('list', { name: 'What the markers mean' })).toHaveTextContent('Trial you already own')
})
test('a trial character you do not own has no owned mark', () => {
  setup(['kafka'])
  expect(screen.getByRole('button', { name: /^robin-name/ }).querySelector('.b-own')).toBeNull()
})
const robinSpot = () => screen.queryByRole('button', { name: /^Team 1 spot 1: robin-name/ })
test('tapping a trial character you own adds your own copy and says so; tapping it again removes it', async () => {
  const user = setup(['robin', 'kafka'])
  const trialTile = () => screen.getAllByRole('button', { name: /^robin-name/ })[0]
  await user.click(trialTile())
  expect(robinSpot()!.querySelector('.b-t')).toBeNull()
  expect(await screen.findByText('Added your own robin-name. Tap the light cone to use the trial.', { selector: '.toast' })).toBeInTheDocument()
  expect(trialTile()).toHaveAttribute('aria-pressed', 'true')
  await user.click(trialTile())
  expect(robinSpot()).toBeNull()
})
test('Mine / Trial in the light cone list switches the copy without removing the character', async () => {
  const user = setup(['robin', 'kafka'])
  await user.click(screen.getAllByRole('button', { name: /^robin-name/ })[1])
  await user.click(within(robinSpot()!).getByRole('button', { name: 'Add a light cone' }))
  expect(screen.getByRole('radio', { name: 'Mine' })).toBeChecked()
  await user.click(screen.getByRole('radio', { name: 'Trial' }))
  expect(robinSpot()!.querySelector('.b-t')).not.toBeNull()
  await user.click(screen.getByRole('radio', { name: 'Mine' }))
  expect(robinSpot()!.querySelector('.b-t')).toBeNull()
})
test('a trial character you do not own joins as the trial, with no switch', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: /^robin-name/ }))
  expect(robinSpot()!.querySelector('.b-t')).not.toBeNull()
  await user.click(within(robinSpot()!).getByRole('button', { name: 'Add a light cone' }))
  expect(screen.queryByRole('radio', { name: 'Trial' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Past Self in Mirror · 5★' }))
  expect(within(robinSpot()!).getByRole('button', { name: 'Change light cone: Past Self in Mirror S1' })).toBeInTheDocument()
})
test('clicking anywhere on a team box selects that team', async () => {
  const user = setup(['kafka'])
  const box = screen.getByRole('group', { name: 'Team 3' })
  await user.click(box.querySelector('.spots')!)
  expect(screen.getByRole('button', { name: 'Select team 3' })).toHaveAttribute('aria-pressed', 'true')
})
test('the how-to tip sits behind an info button and mentions dragging', () => {
  setup(['kafka'])
  const info = screen.getByRole('button', { name: 'How to build teams' })
  const tip = document.getElementById('roster-tip')!
  expect(info).toHaveAttribute('aria-describedby', tip.id)
  expect(tip).toHaveTextContent(/drag/i)
  expect(tip).toHaveTextContent(/count toward the 24/)
  expect(document.querySelector('.roster-bar > .muted')).toBeNull()
})
test('the roster starts in the stacked view: teams on top, characters in their own scrolling box', () => {
  setup(['kafka'])
  const cols = document.querySelector('.roster-cols')!
  expect(cols).toHaveClass('view-stack')
  expect(screen.getByRole('radio', { name: 'Stacked view' })).toBeChecked()
  expect(cols.querySelector('.roster-teams .team-boxes')).not.toBeNull()
  expect(cols.querySelector('.roster-chars')).toHaveTextContent('Your characters')
})
test('side by side view puts characters first (left) and teams second (right), and is remembered', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('radio', { name: 'Side by side view' }))
  const cols = document.querySelector('.roster-cols')!
  expect(cols).toHaveClass('view-side')
  expect(screen.getByRole('radio', { name: 'Side by side view' })).toBeChecked()
  expect(localStorage.getItem('iop.rosterView.v1')).toBe('"side"')
})
test('a saved side by side choice is used on the next visit; junk falls back to stacked', () => {
  localStorage.setItem('iop.rosterView.v1', '"side"')
  setup(['kafka'])
  expect(document.querySelector('.roster-cols')).toHaveClass('view-side')
})
test('an unknown saved view falls back to stacked', () => {
  localStorage.setItem('iop.rosterView.v1', '"grid"')
  setup(['kafka'])
  expect(document.querySelector('.roster-cols')).toHaveClass('view-stack')
})

test('legend has one preview line per patch, only when preview characters exist', () => {
  const pre = { id: 'pre-x', name: 'Pre X', rarity: 5 as const, element: 'Ice' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }
  const pre2 = { ...pre, id: 'pre-y', name: 'Pre Y', preview: '5.0' }
  const pre3 = { ...pre, id: 'pre-z', name: 'Pre Z', preview: '5.0' }
  const { unmount } = render(
    <Harness owned={{}}>
      {api => <RosterTab period={fx.period} catalog={new Map([...fx.catalog, ...[pre, pre2, pre3].map(c => [c.id, c] as const)])} allCharacters={[...fx.chars, pre, pre2, pre3]} {...api} />}
    </Harness>,
  )
  const legend = screen.getByRole('list', { name: 'What the markers mean' })
  expect(legend).toHaveTextContent('Coming in 4.8 (preview)')
  expect(legend).toHaveTextContent('Coming in 5.0 (preview)')
  expect(within(legend).getAllByText(/Coming in 5\.0/)).toHaveLength(1)
  unmount()
  setup(['kafka'])
  expect(screen.getByRole('list', { name: 'What the markers mean' })).not.toHaveTextContent('preview')
})

test('preview characters sit in their own Upcoming section, not under Your characters', async () => {
  const pre = { id: 'pre-x', name: 'Pre X', rarity: 5 as const, element: 'Ice' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }
  const cat = new Map([...fx.catalog, [pre.id, pre]])
  render(
    <Harness owned={ownedOf(['kafka'])}>
      {api => <RosterTab period={fx.period} catalog={cat} allCharacters={[...fx.chars, pre]} {...api} ownedIds={new Set([...api.ownedIds, 'pre-x'])} />}
    </Harness>,
  )
  const upcoming = screen.getByRole('heading', { name: 'Upcoming' }).closest('section')!
  const mine = screen.getByRole('heading', { name: 'Your characters' }).closest('section')!
  expect(within(upcoming).getByRole('button', { name: /^Pre X/ })).toBeInTheDocument()
  expect(within(mine).queryByRole('button', { name: /^Pre X/ })).toBeNull()
  expect(within(mine).getByRole('button', { name: /^kafka-name/ })).toBeInTheDocument()
})

test('an upcoming character can be picked as the friend', async () => {
  const pre = { id: 'pre-x', name: 'Pre X', rarity: 5 as const, element: 'Ice' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }
  const cat = new Map([...fx.catalog, [pre.id, pre]])
  render(
    <Harness catalog={cat}>
      {api => <RosterTab period={fx.period} catalog={cat} allCharacters={[...fx.chars, pre]} {...api} />}
    </Harness>,
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
  const picker = screen.getByRole('heading', { name: 'Borrow any character from a friend' }).closest('section')!
  await user.click(within(picker).getByRole('button', { name: /^Pre X/ }))
  const friend = screen.getByRole('heading', { name: 'Friend' }).closest('section')!
  expect(within(friend).getByRole('img', { name: /^Pre X/ })).toBeInTheDocument()
})

describe('hide banned', () => {
  test('Your characters: the chip hides banned characters but keeps Fairwind ones, and is remembered', async () => {
    const user = setup(['danheng', 'kafka'])
    const chip = screen.getAllByRole('button', { name: 'Hide banned' })[0]
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    await user.click(chip)
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /^danheng-name/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^kafka-name/ })).toBeInTheDocument()
    expect(localStorage.getItem('iop.hideBanned.v1')).toBe('true')
  })
  test('starts on when it was saved', () => {
    localStorage.setItem('iop.hideBanned.v1', 'true')
    setup(['danheng'])
    expect(screen.queryByRole('button', { name: /^danheng-name/ })).toBeNull()
  })
  test('friend picker has its own chip', async () => {
    const user = setup([])
    await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
    const chips = screen.getAllByRole('button', { name: 'Hide banned' })
    expect(chips).toHaveLength(2)
    await user.click(chips[0])
    expect(screen.queryByRole('button', { name: /^topaz-name/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^sw999-name/ })).toBeInTheDocument()
    expect(localStorage.getItem('iop.hideBannedFriend.v1')).toBe('true')
    expect(localStorage.getItem('iop.hideBanned.v1')).toBeNull()
  })
})
describe('hide assigned', () => {
  test('hides characters as they join a team, brings them back when taken out, and is remembered', async () => {
    const user = setup(['kafka', 'danheng'])
    const chip = screen.getByRole('button', { name: 'Hide assigned' })
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    await user.click(chip)
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('iop.hideAssigned.v1')).toBe('true')
    const grid = within(document.querySelector<HTMLElement>('.tile-grid')!)
    await user.click(grid.getByRole('button', { name: /^kafka-name/ }))
    expect(screen.getByText('1/24')).toBeInTheDocument()
    expect(grid.queryByRole('button', { name: /^kafka-name/ })).toBeNull()
    expect(grid.getByRole('button', { name: /^danheng-name/ })).toBeInTheDocument()
    await user.click(within(screen.getByRole('group', { name: 'Team 1' })).getByRole('button', { name: /kafka-name/ }))
    expect(await grid.findByRole('button', { name: /^kafka-name/ })).toBeInTheDocument()
  })
  test('starts on when it was saved, and hides a friend pick you also own', () => {
    localStorage.setItem('iop.hideAssigned.v1', 'true')
    setup(['kafka', 'danheng'], fxPlan({ friend: 'kafka' }))
    const grid = within(document.querySelector<HTMLElement>('.tile-grid')!)
    expect(grid.queryByRole('button', { name: /^kafka-name/ })).toBeNull()
    expect(grid.getByRole('button', { name: /^danheng-name/ })).toBeInTheDocument()
  })
})
test('"+ Add / edit" after Hide banned opens My characters; only in Your characters, only when given', async () => {
  const onMyCharacters = vi.fn()
  render(
    <Harness owned={ownedOf(['kafka'])} initial={fxPlan()}>
      {api => <RosterTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} onMyCharacters={onMyCharacters} />}
    </Harness>,
  )
  const buttons = screen.getAllByRole('button', { name: '+ Add / edit' })
  expect(buttons).toHaveLength(1)
  expect(buttons[0]).toHaveAttribute('title', 'Opens My characters: tick what you own, set Eidolons or import from HoYoLAB')
  await userEvent.click(buttons[0])
  expect(onMyCharacters).toHaveBeenCalledTimes(1)
})
test('no "+ Add / edit" button without onMyCharacters (viewing a shared plan)', () => {
  setup(['kafka'])
  expect(screen.queryByRole('button', { name: '+ Add / edit' })).toBeNull()
})

describe('stacked character box scrolling', () => {
  // jsdom has no layout: every element reports 555px of content and a zero-height rect,
  // so the box gets (window height - 555)px, and needs 280px to scroll on its own.
  const box = () => document.querySelector<HTMLElement>('.roster-chars')!
  const resizeTo = async (height: number) => {
    vi.stubGlobal('innerHeight', height)
    window.dispatchEvent(new Event('resize'))
    await new Promise(r => requestAnimationFrame(() => r(null)))
  }
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} }))
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(555)
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  test('the box is a scroll container only while it has its own height, so a short window scrolls the page', async () => {
    vi.stubGlobal('innerHeight', 1000)
    setup(['kafka'])
    expect(box().style.maxHeight).toBe('445px')
    expect(box()).toHaveClass('own-scroll')
    await resizeTo(999) // 1px too tall still counts: otherwise the page keeps a pointless scrollbar
    expect(box().style.maxHeight).toBe('444px')
    await resizeTo(600)
    expect(box().style.maxHeight).toBe('')
    expect(box()).not.toHaveClass('own-scroll')
    await resizeTo(1000)
    expect(box()).toHaveClass('own-scroll')
  })
})

describe('extras', () => {
  const addExtras = () => screen.getByRole('button', { name: '+ Add extras' })
  const row = () => screen.getByRole('group', { name: 'Extras' })
  const tap = (user: ReturnType<typeof userEvent.setup>, id: string) => user.click(screen.getByRole('button', { name: new RegExp(`^${id}-name`) }))
  afterEach(() => vi.restoreAllMocks())

  test('off until asked for; then one row of 8 marked as not confirmed, without a name or note to edit', async () => {
    const user = setup(['kafka'])
    expect(screen.queryByRole('group', { name: 'Extras' })).toBeNull()
    await user.click(addExtras())
    expect(within(row()).getAllByRole('button', { name: /^Extras spot [1-8], empty$/ })).toHaveLength(8)
    expect(row()).toHaveTextContent('Optional, not confirmed')
    expect(screen.getByText('0/24')).toBeInTheDocument() // /32 only once an extra is used
    expect(screen.queryByRole('button', { name: '+ Add extras' })).toBeNull()
    expect(within(row()).queryByRole('textbox')).toBeNull()
    expect(within(row()).queryByRole('button', { name: /rename/i })).toBeNull()
    expect(screen.getAllByRole('group', { name: /^Team \d$/ })).toHaveLength(6)
  })

  test('selected extras fill in order, across all 8 places', async () => {
    const user = setup(fxIds(5))
    await user.click(addExtras())
    await user.click(screen.getByRole('button', { name: 'Select extras' }))
    for (const id of fxIds(5)) await tap(user, id)
    expect(within(row()).getByRole('button', { name: 'Extras spot 5: c05-name' })).toBeInTheDocument()
    expect(row()).toHaveTextContent('5/8')
    expect(screen.getByRole('button', { name: 'Select extras' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^c05-name.*in extras/i })).toBeInTheDocument()
  })

  test('Remove asks only when someone is in there', async () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = setup(fxIds(2))
    await user.click(addExtras())
    await user.click(screen.getByRole('button', { name: 'Remove extras' }))
    expect(ask).not.toHaveBeenCalled()
    await user.click(addExtras())
    await user.click(screen.getByRole('button', { name: 'Select extras' }))
    for (const id of fxIds(2)) await tap(user, id)
    await user.click(screen.getByRole('button', { name: 'Remove extras' }))
    expect(ask).toHaveBeenCalledWith('Remove the extras? The 2 characters in them leave your roster and every stage.')
    expect(row()).toHaveTextContent('2/8')
    ask.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Remove extras' }))
    expect(screen.queryByRole('group', { name: 'Extras' })).toBeNull()
    expect(screen.getByText('0/24')).toBeInTheDocument()
  })

  test('changing to a plan without extras while they are selected: the next character goes to a team', async () => {
    render(
      <Harness owned={ownedOf(['kafka'])}>
        {api => <>
          <button onClick={() => api.dispatch({ type: 'replace', plan: fxPlan() })}>other plan</button>
          <RosterTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />
        </>}
      </Harness>,
    )
    const user = userEvent.setup()
    await user.click(addExtras())
    await user.click(screen.getByRole('button', { name: 'Select extras' }))
    await user.click(screen.getByRole('button', { name: 'other plan' }))
    await tap(user, 'kafka')
    expect(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' })).toBeInTheDocument()
  })

  /** Extras on, with these ids in the first 4 of the 8 places. */
  const withFirstExtras = (ids: string[], teams = fxPlan().teams) =>
    ({ ...fxPlan(), roster: [...teams.flat(), ...ids].filter((id): id is string => !!id), teams: [...teams, [0, 1, 2, 3].map(i => ids[i] ?? null), [null, null, null, null]] })

  test('selected extras with the first 4 places filled by dragging: the next character takes the 5th', async () => {
    render(
      <Harness owned={ownedOf(fxIds(5))} initial={withFirstExtras([])}>
        {api => <>
          {/* What four drags do: the places fill up without a tap on a character. */}
          <button onClick={() => api.dispatch({ type: 'replace', plan: withFirstExtras(fxIds(4)) })}>drag four in</button>
          <RosterTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />
        </>}
      </Harness>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Select extras' }))
    await user.click(screen.getByRole('button', { name: 'drag four in' }))
    await tap(user, 'c05')
    expect(within(row()).getByRole('button', { name: 'Extras spot 5: c05-name' })).toBeInTheDocument()
    expect(screen.queryByText('Extras are full')).toBeNull()
  })

  test('a full team hands over to the other teams before the extras', async () => {
    const user = setup(fxIds(5), withFirstExtras([]))
    await user.click(screen.getByRole('button', { name: 'Select team 6' }))
    for (const id of fxIds(5)) await tap(user, id)
    expect(screen.getByRole('button', { name: 'Team 1 spot 1: c05-name' })).toBeInTheDocument()
    expect(row()).toHaveTextContent('0/8')
  })

  test('Next turns gold at 24: extras are optional', async () => {
    render(
      <Harness owned={ownedOf(fxIds(24))} initial={fxPlan({ roster: fxIds(24) })}>
        {api => <RosterTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} onNext={() => {}} />}
      </Harness>,
    )
    await userEvent.setup().click(addExtras())
    expect(screen.getByRole('button', { name: /^Next: Stages/ })).toHaveClass('primary')
  })
})
