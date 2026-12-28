import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../data/periods'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
import { loadPlan, savePlan } from '../plan/storage'
import { fx, fxIds, fxPlan, withStages } from '../test/fixtures'
import { Harness, ownedOf } from '../test/harness'
import App from './App'
import OverviewTab from './OverviewTab'

vi.mock('html-to-image', () => ({
  toPng: vi.fn(async () => 'data:image/png;base64,AAAA'),
  toBlob: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
}))

const p1 = periods.find(p => p.id === 'p1')!

function setupOverview(initial = withStages(fxPlan({ roster: fxIds(4) }), { '1': 0 })) {
  render(
    <Harness owned={ownedOf(fxIds(4))} initial={initial}>
      {api => <OverviewTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
    </Harness>,
  )
  return userEvent.setup()
}

test('overview lists played stages only', () => {
  setupOverview()
  const rows = within(screen.getByRole('list', { name: 'Stages in route order' })).getAllByRole('listitem')
  expect(rows).toHaveLength(12)
  expect(screen.getByRole('listitem', { name: 'Stage 7A' })).toBeInTheDocument()
  expect(screen.queryByRole('listitem', { name: 'Stage 7B' })).toBeNull()
})

test('overview header shows period and bans, not the roster faces', () => {
  setupOverview()
  expect(screen.queryByLabelText('Roster')).toBeNull()
  expect(screen.getByText(/^Banned:/)).toBeInTheDocument()
})

test('copy link copies a short link', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, code: 'abcd1234' })))
  const user = setupOverview()
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(screen.getByRole('button', { name: 'Copy share link' }))
  expect(await screen.findByText('Link copied', { selector: '.toast' })).toBeInTheDocument()
  expect(writeText).toHaveBeenCalledWith(`${location.origin}/s/abcd1234`)
  expect(screen.getByText('The link holds your plan and your characters. Short links last a year.')).toBeInTheDocument()
  vi.unstubAllGlobals()
})

test('copy link falls back to the full link when the server fails', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
  const user = setupOverview()
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(screen.getByRole('button', { name: 'Copy share link' }))
  expect(await screen.findByText("Couldn't make a short link, copied the full link instead.", { selector: '.toast' })).toBeInTheDocument()
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#plan='))
  vi.unstubAllGlobals()
})

const sharedPlan = () => ({ ...emptyPlan(p1), roster: ['1310', '1005'], teams: [['1310', '1005', null, null], ...emptyPlan(p1).teams.slice(1)], slots: { ...emptyPlan(p1).slots, '1': ['1310', '1005', null, null] }, stageTeams: { ...emptyPlan(p1).stageTeams, '1': 0 } })

test('shared plan banner and save', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  const shared = sharedPlan()
  window.location.hash = '#plan=' + encodePlan(shared, null)
  render(<App />)
  expect(screen.getByText('Viewing a shared plan')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save as my plan' }))
  expect(loadPlan(p1)).toEqual(shared)
  expect(window.location.hash).toBe('')
  expect(screen.queryByText('Viewing a shared plan')).toBeNull()
})

test('back to my plan keeps the own plan', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  const own = { ...emptyPlan(p1), roster: ['1408'], teams: [['1408', null, null, null], ...emptyPlan(p1).teams.slice(1)] }
  savePlan(own)
  window.location.hash = '#plan=' + encodePlan(sharedPlan(), null)
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Back to my plan' }))
  expect(loadPlan(p1)).toEqual(own)
  expect(screen.getByRole('tab', { name: '1 · Roster 1/24' })).toBeInTheDocument()
})

test('broken link message', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  window.location.hash = '#plan=zzz'
  render(<App />)
  expect(await screen.findByText('This share link is broken or from a newer version.', { selector: '.toast' })).toBeInTheDocument()
  expect(screen.queryByText('Viewing a shared plan')).toBeNull()
})

test('shared plan with banned char', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  const shared = { ...sharedPlan(), roster: ['1004'], teams: [['1004', null, null, null], ...emptyPlan(p1).teams.slice(1)], slots: { ...emptyPlan(p1).slots, '1': ['1004', null, null, null] } }
  window.location.hash = '#plan=' + encodePlan(shared, null)
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: '2 · Stages' }))
  expect(screen.getByRole('img', { name: /^Stage 1 slot 1: Welt/ })).toHaveAccessibleName(/Imaginary is banned/)
  expect(screen.getByRole('img', { name: /^Stage 1 slot 1: Welt/ })).toHaveAccessibleName(/You don't own this character/)
})

describe('a link with the sharer\'s box', () => {
  const welt = () => ({ ...sharedPlan(), roster: ['1004'], teams: [['1004', null, null, null], ...emptyPlan(p1).teams.slice(1)], slots: { ...emptyPlan(p1).slots, '1': ['1004', null, null, null] } })

  test('shows their characters: no not-owned mark, their Eidolon, banner says so', async () => {
    localStorage.setItem('iop.owned.v1', '{}')
    window.location.hash = '#plan=' + encodePlan(welt(), { '1004': 2 })
    render(<App />)
    expect(screen.getByText(/Showing their characters/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: '2 · Stages' }))
    expect(screen.getByRole('img', { name: /^Stage 1 slot 1: Welt/ })).not.toHaveAccessibleName(/You don't own this character/)
    await userEvent.click(screen.getByRole('tab', { name: '3 · Overview' }))
    expect(within(screen.getByRole('listitem', { name: 'Stage 1' })).getByText('E2')).toBeInTheDocument()
  })

  test('hides My characters while viewing; saving keeps my own box', async () => {
    localStorage.setItem('iop.owned.v1', '{"1005":1}')
    window.location.hash = '#plan=' + encodePlan(welt(), { '1004': 2 })
    render(<App />)
    expect(screen.queryByRole('button', { name: 'My characters' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save as my plan' }))
    expect(localStorage.getItem('iop.owned.v1')).toBe('{"1005":1}')
    expect(screen.getByRole('button', { name: 'My characters' })).toBeInTheDocument()
  })

  test('a visitor with no box of their own is not asked for one while viewing', () => {
    localStorage.removeItem('iop.owned.v1')
    window.location.hash = '#plan=' + encodePlan(welt(), { '1004': 2 })
    render(<App />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('an old link without a box keeps the old banner', () => {
    localStorage.setItem('iop.owned.v1', '{}')
    window.location.hash = '#plan=' + encodePlan(welt(), null)
    render(<App />)
    expect(screen.queryByText(/Showing their characters/)).toBeNull()
    expect(screen.getByText(/Characters you don't own are marked/)).toBeInTheDocument()
  })
})

test('expired short link message', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  window.location.hash = '#plan-missing'
  render(<App />)
  expect(await screen.findByText("This short link has expired or doesn't exist.", { selector: '.toast' })).toBeInTheDocument()
  expect(window.location.hash).toBe('')
})

test('normal-wave stages show the normal enemy emblem', () => {
  setupOverview()
  const row = screen.getByRole('listitem', { name: 'Stage 1' })
  expect(row.querySelector('img.emblem')).toHaveAttribute('src', '/icons/normal-wave.png')
})

test('Copy image puts the PNG on the clipboard', async () => {
  const user = setupOverview()
  class FakeItem { data: Record<string, unknown>; constructor(data: Record<string, unknown>) { this.data = data } }
  vi.stubGlobal('ClipboardItem', FakeItem)
  const write = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator.clipboard, 'write', { value: write, configurable: true })
  await user.click(screen.getByRole('button', { name: 'Copy image' }))
  expect(await screen.findByText(/Image copied/, { selector: '.toast' })).toBeInTheDocument()
  const item = write.mock.calls[0][0][0] as FakeItem
  expect(Object.keys(item.data)).toEqual(['image/png'])
  vi.unstubAllGlobals()
})

test('Save PNG crops the card to its content while capturing', async () => {
  const { toPng } = await import('html-to-image')
  const seen: boolean[] = []
  vi.mocked(toPng).mockImplementationOnce(async node => { seen.push((node as HTMLElement).classList.contains('exporting')); return 'data:image/png;base64,AAAA' })
  const user = setupOverview()
  await user.click(screen.getByRole('button', { name: 'Save PNG' }))
  expect(seen).toEqual([true])
  expect(document.querySelector('.overview.card')).not.toHaveClass('exporting')
})

test('Copy image crops the card to its content while capturing', async () => {
  const { toBlob } = await import('html-to-image')
  const seen: boolean[] = []
  vi.mocked(toBlob).mockImplementationOnce(async node => { seen.push((node as HTMLElement).classList.contains('exporting')); return new Blob(['png'], { type: 'image/png' }) })
  class FakeItem { data: Record<string, Promise<Blob>>; constructor(data: Record<string, Promise<Blob>>) { this.data = data } }
  vi.stubGlobal('ClipboardItem', FakeItem)
  const write = vi.fn(async (items: FakeItem[]) => { await items[0].data['image/png'] })
  Object.defineProperty(navigator.clipboard, 'write', { value: write, configurable: true })
  const user = setupOverview()
  await user.click(screen.getByRole('button', { name: 'Copy image' }))
  expect(await screen.findByText(/Image copied/, { selector: '.toast' })).toBeInTheDocument()
  expect(seen).toEqual([true])
  expect(document.querySelector('.overview.card')).not.toHaveClass('exporting')
  vi.unstubAllGlobals()
})

test('Copy image explains when the browser cannot copy images', async () => {
  const user = setupOverview()
  vi.stubGlobal('ClipboardItem', undefined)
  await user.click(screen.getByRole('button', { name: 'Copy image' }))
  expect(await screen.findByText(/can't copy images.*Save PNG/, { selector: '.toast' })).toBeInTheDocument()
  vi.unstubAllGlobals()
})

describe('Show bench toggle', () => {
  const setupBench = () => {
    render(
      <Harness owned={ownedOf([...fxIds(6), 'danheng', 'sw999'])} initial={withStages(fxPlan({ roster: fxIds(4) }), { '1': 0 })}>
        {api => <OverviewTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
      </Harness>,
    )
    return userEvent.setup()
  }

  test('off by default: no bench on the card', () => {
    setupBench()
    expect(screen.getByRole('switch', { name: 'Show bench' })).not.toBeChecked()
    expect(screen.queryByRole('region', { name: 'Bench' })).toBeNull()
  })

  test('on: lists owned, allowed characters not in a team, and remembers the choice', async () => {
    const user = setupBench()
    await user.click(screen.getByRole('switch', { name: 'Show bench' }))
    const bench = screen.getByRole('region', { name: 'Bench' })
    expect(within(bench).getByText('3 owned, not in a team')).toBeInTheDocument()
    expect(within(bench).getAllByRole('img').map(i => i.getAttribute('aria-label')?.split(':')[0].split(' ·')[0]))
      .toEqual(['sw999-name', 'c05-name', 'c06-name'])
    expect(document.querySelector('.overview.card')).toContainElement(bench)
    expect(localStorage.getItem('iop.showBench.v1')).toBe('true')
  })

  test('says so when everyone owned is already in a team', async () => {
    render(
      <Harness owned={ownedOf(fxIds(4))} initial={fxPlan({ roster: fxIds(4) })}>
        {api => <OverviewTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
      </Harness>,
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Show bench' }))
    expect(within(screen.getByRole('region', { name: 'Bench' })).getByText('Everyone you own is in a team.')).toBeInTheDocument()
  })
})

test('each stage row shows its team name', () => {
  setupOverview(withStages(fxPlan({ roster: fxIds(8), teamNames: ['', 'Wave clear'] }), { '1': 0, '2': 1 }))
  const rows = within(screen.getByRole('list', { name: 'Stages in route order' })).getAllByRole('listitem')
  expect(within(rows[0]).getByText('Team 1')).toBeInTheDocument()
  expect(within(rows[1]).getByText('Wave clear')).toBeInTheDocument()
  expect(within(rows[2]).queryByText(/Team/)).toBeNull()
})
test('each row joins the team note and the stage note: "team · stage"; either alone when the other is empty', () => {
  const p = withStages(fxPlan({ roster: fxIds(8), teamNotes: ['Ult first'] }), { '1': 0, '2': 0, '3': 1 })
  setupOverview({ ...p, notes: { '1': 'Break left', '3': 'AoE' } })
  const rows = within(screen.getByRole('list', { name: 'Stages in route order' })).getAllByRole('listitem')
  expect(rows[0].querySelector('.ov-note')).toHaveTextContent('Ult first·Break left')
  expect(rows[1].querySelector('.ov-note')).toHaveTextContent(/^Ult first$/)
  expect(rows[2].querySelector('.ov-note')).toHaveTextContent(/^AoE$/)
  expect(within(rows[0]).getByText('Ult first')).toHaveClass('ov-team-note')
})
test('a team note of only spaces adds no stray separator to the overview row', () => {
  const p = withStages(fxPlan({ roster: fxIds(8), teamNotes: ['   '] }), { '1': 0 })
  setupOverview({ ...p, notes: { '1': 'Break left' } })
  const rows = within(screen.getByRole('list', { name: 'Stages in route order' })).getAllByRole('listitem')
  expect(rows[0].querySelector('.ov-note')).toHaveTextContent(/^Break left$/)
  expect(rows[0].querySelector('.ov-sep')).toBeNull()
})
test('a stage with a traded character shows the real lineup and says edited', () => {
  const stageSwaps = { '1': [{ out: 'c02', in: 'c05' }] }
  setupOverview(withStages({ ...fxPlan({ roster: fxIds(5) }), stageSwaps }, { '1': 0, '2': 0 }))
  const row = (n: string) => within(screen.getByRole('listitem', { name: `Stage ${n}` }))
  expect(row('1').getByRole('img', { name: /c05-name/ })).toBeInTheDocument()
  expect(row('1').queryByRole('img', { name: /c02-name/ })).toBeNull()
  expect(row('1').getByText('edited')).toBeInTheDocument()
  expect(row('2').queryByText('edited')).toBeNull()
})

describe('layout switch', () => {
  const card = () => document.querySelector('.overview.card')
  const view = (name: string) => screen.getByRole('radio', { name })

  test('one screen is the default, marked NEW, with the old list next to it', () => {
    setupOverview()
    expect(card()).toHaveClass('wide')
    expect(view('One screen view')).toBeChecked()
    expect(screen.getByText('NEW')).toBeInTheDocument()
  })

  test('List brings the old layout back, remembers it and drops the NEW mark', async () => {
    const user = setupOverview()
    await user.click(view('List view'))
    expect(card()).not.toHaveClass('wide')
    expect(screen.queryByText('NEW')).toBeNull()
    cleanup()
    setupOverview()
    expect(card()).not.toHaveClass('wide')
    expect(view('List view')).toBeChecked()
  })

  test('clicking the current layout keeps it and drops the NEW mark', async () => {
    const user = setupOverview()
    await user.click(view('One screen view'))
    expect(card()).toHaveClass('wide')
    expect(screen.queryByText('NEW')).toBeNull()
  })
})

describe('extras on the card', () => {
  test('each extra is shown, inside the part that gets copied', () => {
    const p = fxPlan({ roster: fxIds(4) })
    setupOverview({ ...p, roster: [...p.roster, 'c05', 'c06'], teams: [...p.teams, ['c05', null, null, null], ['c06', null, null, null]] })
    const extras = screen.getByRole('region', { name: 'Extras' })
    expect(within(extras).getAllByRole('img').map(i => i.getAttribute('aria-label')?.split(/[: ]/)[0])).toEqual(['c05-name', 'c06-name'])
    expect(document.querySelector('.overview.card')).toContainElement(extras)
  })
  test('nothing without extras, or while they are still empty', () => {
    const p = fxPlan({ roster: fxIds(4) })
    setupOverview()
    expect(screen.queryByRole('region', { name: 'Extras' })).toBeNull()
    cleanup()
    setupOverview({ ...p, teams: [...p.teams, [null, null, null, null], [null, null, null, null]] })
    expect(screen.queryByRole('region', { name: 'Extras' })).toBeNull()
  })
})

test('Copy as text lists the teams, then the stages that use them', async () => {
  const placed = withStages(fxPlan({
    roster: ['kafka', 'robin', 'c01'], friend: 'ff', friendE: 6, teams: [['kafka', 'robin', 'ff', null], ['c01', null, null, null], ...Array.from({ length: 4 }, () => [null, null, null, null])],
    teamNames: ['Main'], teamNotes: ['Kafka first'], notes: { '1': 'save ult' },
    stageSwaps: { '2': [{ out: 'kafka', in: 'c01' }] },
  }), { '1': 0, '2': 0 })
  const period = structuredClone(fx.period)
  period.enemyStatsUnconfirmed = true
  period.difficulties['4'].stages[2].enemy = { name: 'Argenti', weaknesses: ['Fire', 'Ice'] }
  render(
    <Harness owned={{ kafka: 2, c01: null }} initial={placed}>
      {api => <OverviewTab period={period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
    </Harness>,
  )
  const user = userEvent.setup()
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(screen.getByRole('button', { name: 'Copy as text' }))
  expect(await screen.findByText('Text copied', { selector: '.toast' })).toBeInTheDocument()
  const text = writeText.mock.calls[0][0]
  expect(text.split('\n').slice(0, 13)).toEqual([
    "Isee's Odyssey: Fixture Period (preview)",
    'Banned: Imaginary, The Hunt',
    '',
    'TEAMS',
    'Main: kafka-name (E2), robin-name (trial), ff-name (friend, E6)',
    '  Note: Kafka first',
    'Team 2: c01-name',
    '',
    'STAGES',
    '1. Normal wave: Main',
    '  Note: save ult',
    '2. Normal wave: Main, edited (c01-name, robin-name, ff-name)',
    '3. Argenti (elite, usually weak to Fire, Ice): no team',
  ])
  expect(text).toContain('7A. ')
  expect(text).not.toContain('7B. ')
})
