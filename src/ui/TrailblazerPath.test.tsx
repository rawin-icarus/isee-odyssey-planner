import { useReducer } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { catalog as real } from '../data/catalog'
import { multiPathName, withAllPaths } from '../data/multiPath'
import type { Catalog, Character } from '../data/types'
import { planReducer, type Plan } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'
import { fx, fxPlan } from '../test/fixtures'
import RosterTab from './RosterTab'
import { ToastProvider } from './Toast'

// Fixture catalog + the real Trailblazer cards up to Elation, and a made-up upcoming one (patch days change the real one). The fixture period bans Imaginary, so Harmony is banned.
const tbs: Character[] = [...real.values()].filter(c => multiPathName(c) === 'Trailblazer' && Number(c.id) <= 8010)
tbs.push({ ...tbs[0], id: 'pre-tb', name: 'Trailblazer (Finality)', path: 'Finality', preview: '9.9' })
const catalog: Catalog = new Map([...fx.catalog, ...tbs.map(c => [c.id, c] as const)])
const allCharacters = [...fx.chars, ...tbs]

function Wrap({ owned, initial }: { owned: OwnedMap; initial: Plan }) {
  const ownedIds = withAllPaths(new Set(Object.keys(owned)), catalog)
  const [plan, dispatch] = useReducer(planReducer({ period: fx.period, catalog, owned: ownedIds }), initial)
  return (
    <ToastProvider>
      <RosterTab period={fx.period} catalog={catalog} allCharacters={allCharacters} plan={plan} dispatch={dispatch}
        owned={owned} ownedIds={ownedIds} />
    </ToastProvider>
  )
}
function setup(initial = fxPlan(), owned: OwnedMap = { '8008': 6 }) {
  render(<Wrap owned={owned} initial={initial} />)
  return userEvent.setup()
}
const poolTbs = () => screen.queryAllByRole('button', { name: /^Trailblazer \(/ })
  .filter(el => !el.getAttribute('aria-label')?.startsWith('Team') && !el.getAttribute('aria-label')?.includes('Finality'))

test('the pool shows a single Trailblazer card, the one you own', () => {
  setup()
  expect(poolTbs()).toHaveLength(1)
  expect(poolTbs()[0]).toHaveAccessibleName(/^Trailblazer \(Remembrance\)/)
})

test('the path menu lists released paths; banned ones are disabled; no Finality', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Change Trailblazer path' }))
  const menu = screen.getByRole('listbox', { name: 'Trailblazer path' })
  const options = within(menu).getAllByRole('option')
  expect(options.map(o => o.textContent)).toEqual([
    expect.stringContaining('Destruction'), expect.stringContaining('Preservation'), expect.stringContaining('Harmony'),
    expect.stringContaining('Remembrance'), expect.stringContaining('Elation'),
  ])
  expect(within(menu).getByRole('option', { name: /Harmony/ })).toHaveAttribute('aria-disabled', 'true')
  expect(within(menu).getByRole('option', { name: /Harmony/ })).toHaveAccessibleName(/Imaginary is banned/)
  expect(within(menu).queryByRole('option', { name: /Finality/ })).toBeNull()
})

test('before placing, picking a path changes the pool card and adds nobody', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Change Trailblazer path' }))
  await user.click(screen.getByRole('option', { name: /Elation/ }))
  expect(poolTbs()[0]).toHaveAccessibleName(/^Trailblazer \(Elation\)/)
  expect(screen.getByText('0/24')).toBeInTheDocument()
  expect(screen.queryByRole('listbox')).toBeNull()
})

test('a placed Trailblazer swaps path in the same team spot', async () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[1] = ['kafka', '8010', null, null]
  const user = setup(fxPlan({ teams, roster: ['kafka', '8010'] }), { '8008': 6, kafka: 0 })
  const spot = screen.getByRole('button', { name: 'Team 2 spot 2: Trailblazer (Elation)' })
  await user.click(within(spot).getByRole('button', { name: 'Change Trailblazer path' }))
  await user.click(screen.getByRole('option', { name: /Destruction/ }))
  expect(screen.getByRole('button', { name: 'Team 2 spot 2: Trailblazer (Destruction)' })).toBeInTheDocument()
  expect(screen.getByText('2/24')).toBeInTheDocument()
})

test('a banned path cannot be picked', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Change Trailblazer path' }))
  await user.click(screen.getByRole('option', { name: /Harmony/ }))
  expect(poolTbs()[0]).toHaveAccessibleName(/^Trailblazer \(Remembrance\)/)
})

test('clicking the path badge does not add the card to the roster', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Change Trailblazer path' }))
  expect(screen.getByText('0/24')).toBeInTheDocument()
})

test('Escape closes the menu', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Change Trailblazer path' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).toBeNull()
})

test('owning no Trailblazer: no Trailblazer card', () => {
  setup(fxPlan(), { kafka: 0 })
  expect(poolTbs()).toHaveLength(0)
})
