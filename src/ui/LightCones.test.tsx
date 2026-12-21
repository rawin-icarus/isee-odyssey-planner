import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { allCharacters } from '../data/catalog'
import { periods } from '../data/periods'
import { charsLink } from '../plan/charsLink'
import type { ConeMap } from '../plan/cones'
import { emptyPlan, planReducer } from '../plan/plan'
import { encodePlan } from '../plan/share'
import { loadCones, saveCones, savePlan } from '../plan/storage'
import App from './App'
import { CharsOffer } from './CharsOffer'
import ImportBox from './ImportBox'
import ConePicker from './roster/ConePicker'
import { ToastProvider } from './Toast'
import { catalog } from '../data/catalog'

const FF = '1310', KAFKA = '1005', RM = '1303'
const DREAMS = { id: '23025', s: 1 }, PAST = { id: '23019', s: 5 }
const owned = { [FF]: 2, [KAFKA]: 0, [RM]: 1 }
const planWith = (id: string) =>
  planReducer({ period: periods[0], catalog, owned: new Set(Object.keys(owned)) })(emptyPlan(periods[0]), { type: 'addToTeam', charId: id })
const placeable = [FF, KAFKA, RM].find(id => planWith(id).roster.length)!
const spot = () => screen.getByRole('button', { name: /^Team 1 spot 1:/ })

function start(cones: ConeMap = {}, hash = '') {
  localStorage.setItem('iop.owned.v1', JSON.stringify(owned))
  saveCones(cones)
  savePlan(planWith(placeable))
  history.replaceState(null, '', `/${hash}`)
  render(<App />)
  return userEvent.setup()
}
afterEach(() => history.replaceState(null, '', '/'))

test('changing a light cone in a team is saved, shows on the character list, and keeps the character', async () => {
  const user = start({ [placeable]: PAST })
  const tile = () => screen.getByRole('button', { name: new RegExp(`^${catalog.get(placeable)!.name} · ${catalog.get(placeable)!.element}`) })
  expect(tile()).toHaveAccessibleName(/Past Self in Mirror S5/)
  await user.click(within(spot()).getByRole('button', { name: /^Change light cone/ }))
  await user.click(screen.getByRole('button', { name: /^Destruction( \(|$)/ }))
  await user.click(screen.getByRole('button', { name: 'Whereabouts Should Dreams Rest · 5★' }))
  await user.click(screen.getByRole('button', { name: 'S3' }))
  expect(loadCones()).toEqual({ [placeable]: { id: '23025', s: 3 } })
  expect(tile()).toHaveAccessibleName(/Whereabouts Should Dreams Rest S3/)
  expect(spot()).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  expect(loadCones()).toEqual({})
})
test("a shared plan shows the sharer's light cones; changing them never touches yours", async () => {
  const user = start({ [placeable]: PAST }, `#plan=${encodePlan(planWith(placeable), owned, { [placeable]: DREAMS })}`)
  await user.click(within(spot()).getByRole('button', { name: 'Change light cone: Whereabouts Should Dreams Rest S1' }))
  await user.click(screen.getByRole('button', { name: 'S4' }))
  expect(within(spot()).getByRole('button', { name: /S4$/ })).toBeInTheDocument()
  expect(loadCones()).toEqual({ [placeable]: PAST })
  await user.click(screen.getByRole('button', { name: 'Back to my plan' }))
  expect(within(spot()).getByRole('button', { name: 'Change light cone: Past Self in Mirror S5' })).toBeInTheDocument()
})
test('the Overview shows them without a button', async () => {
  const p = planReducer({ period: periods[0], catalog, owned: new Set(Object.keys(owned)) })(planWith(placeable), { type: 'placeTeam', team: 0, stageId: '1' })
  const user = start({}, `#plan=${encodePlan(p, owned, { [placeable]: DREAMS })}`)
  await user.click(screen.getByRole('tab', { name: /Overview/ }))
  expect(screen.getByRole('img', { name: /Whereabouts Should Dreams Rest S1/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /light cone/i })).toBeNull()
})

const picker = (props: Partial<Parameters<typeof ConePicker>[0]> = {}) => {
  const onChange = vi.fn(), card = vi.fn()
  render(<ToastProvider><div onClick={card} onPointerDown={card} onTouchStart={card}><ConePicker name="Firefly" path="Destruction" value={undefined} onChange={onChange} {...props} /></div></ToastProvider>)
  return { onChange, card, user: userEvent.setup() }
}
const list = () => [...document.querySelectorAll('.cone-grid button')].map(b => b.getAttribute('aria-label')!)

test('the list opens on the own path, other paths are one tap away, and nothing reaches the card', async () => {
  const { onChange, card, user } = picker()
  await user.click(screen.getByRole('button', { name: 'Add a light cone' }))
  expect(screen.getByRole('button', { name: "Destruction (Firefly's path)" })).toHaveAttribute('aria-pressed', 'true')
  expect(list()[0]).toMatch(/5★$/)
  expect(list().at(-1)).toMatch(/3★$/)
  expect(screen.getByRole('button', { name: 'S1' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Abundance' }))
  const pick = screen.getByRole('button', { name: 'Multiplication · 3★' })
  fireEvent.touchStart(pick)
  await user.click(pick)
  expect(onChange).toHaveBeenCalledWith({ id: '20015', s: 1 })
  expect(card).not.toHaveBeenCalled()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('a path without light cones, and a light cone we do not know, still work', async () => {
  const { user } = picker({ path: 'Finality', value: { id: '99999', s: 1 } })
  await user.click(screen.getByRole('button', { name: 'Add a light cone' }))
  expect(list().length).toBeGreaterThan(5)
})

const box = (cones: ConeMap) => {
  const setOwned = vi.fn()
  render(<ImportBox owned={owned} setOwned={setOwned} cones={cones} />)
  const paste = (text: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value: text } })
  return { setOwned, paste, user: userEvent.setup() }
}
const scan = (light_cones: unknown[]) => JSON.stringify({ source: 'HSR-Scanner', light_cones, characters: [{ id: FF, eidolon: 2 }] })
const worn = [{ id: '23025', superimposition: 1, location: FF }]

test('Replace takes the file’s light cones; Add and update leaves the other characters alone', async () => {
  const { setOwned, paste, user } = box({ [FF]: PAST, [KAFKA]: PAST })
  paste(scan(worn))
  expect(screen.getByText(/Light cones are updated too\./)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^Replace/ }))
  expect(setOwned).toHaveBeenLastCalledWith({ [FF]: 2 }, { [FF]: DREAMS })
  paste(scan(worn))
  await user.click(screen.getByRole('button', { name: 'Add and update only' }))
  expect(setOwned).toHaveBeenLastCalledWith(owned, { [FF]: DREAMS, [KAFKA]: PAST })
})
test('a file without light cones leaves yours alone', async () => {
  const { setOwned, paste, user } = box({ [FF]: PAST })
  paste(scan([]))
  await user.click(screen.getByRole('button', { name: /^Replace/ }))
  expect(setOwned).toHaveBeenLastCalledWith({ [FF]: 2 })
})
test('a characters link counts a different light cone as a change', async () => {
  const onSave = vi.fn()
  render(<CharsOffer owned={owned} incoming={owned} unknown={0} cones={{ [FF]: PAST, [RM]: PAST }} incomingCones={{ [FF]: DREAMS, [RM]: PAST }} onSave={onSave} onCancel={() => {}} />)
  expect(screen.getByText(/1 light cone change\./)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add and update' }))
  expect(onSave).toHaveBeenCalledWith(owned, { [FF]: DREAMS, [RM]: PAST })
})
test('an opened characters link saves its light cones', async () => {
  const user = start({}, charsLink({ [KAFKA]: 0 }, '', { [KAFKA]: PAST }))
  await user.click(screen.getByRole('button', { name: 'Add and update' }))
  expect(loadCones()).toEqual({ [KAFKA]: PAST })
})
test('the catalog still has the characters these tests use', () => expect(allCharacters.filter(c => c.id in owned)).toHaveLength(3))
test('My characters: one popup changes the Eidolon and light cone of ticked characters; Escape closes only the popup', async () => {
  const user = start({ [KAFKA]: PAST })
  await user.click(screen.getByRole('button', { name: 'My characters' }))
  const win = within(screen.getByRole('dialog', { name: 'My characters' }))
  const kafka = () => win.getByRole('button', { name: /^Kafka/ })
  expect(kafka()).toHaveAccessibleName(/Past Self in Mirror S5/)
  expect(document.querySelectorAll('.char-grid .b-cone')).toHaveLength(3)
  await user.click(within(kafka()).getByRole('button', { name: /light cone/ }))
  await user.click(screen.getByRole('button', { name: 'E4' }))
  await user.click(screen.getByRole('button', { name: 'S2' }))
  expect(JSON.parse(localStorage['iop.owned.v1'])).toEqual({ ...owned, [KAFKA]: 4 })
  expect(loadCones()).toEqual({ [KAFKA]: { ...PAST, s: 2 } })
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog', { name: /light cone/ })).toBeNull()
  expect(screen.getByRole('dialog', { name: 'My characters' })).toBeInTheDocument()
})
test('changing the Eidolon in a team saves it to My characters', async () => {
  const user = start()
  await user.click(within(spot()).getByRole('button', { name: 'Add a light cone' }))
  await user.click(screen.getByRole('button', { name: 'E5' }))
  expect(JSON.parse(localStorage['iop.owned.v1'])).toEqual({ ...owned, [placeable]: 5 })
  expect(within(spot()).getByRole('button', { name: 'Change Eidolon: E5' })).toBeInTheDocument()
})
test("on a shared plan the Eidolon changes on screen only", async () => {
  const user = start({}, `#plan=${encodePlan(planWith(placeable), owned)}`)
  await user.click(within(spot()).getByRole('button', { name: 'Add a light cone' }))
  await user.click(screen.getByRole('button', { name: 'E6' }))
  expect(spot().querySelector('.b-e')).toHaveTextContent('E6')
  expect(JSON.parse(localStorage['iop.owned.v1'])).toEqual(owned)
})
test('an old link without the sharer’s box offers no Eidolon', async () => {
  const user = start({}, `#plan=${encodePlan(planWith(placeable), null)}`)
  await user.click(within(spot()).getByRole('button', { name: 'Add a light cone' }))
  expect(screen.queryByRole('button', { name: 'E6' })).toBeNull()
})
test('stage cards show the light cone and name it', async () => {
  const p = planReducer({ period: periods[0], catalog, owned: new Set(Object.keys(owned)) })(planWith(placeable), { type: 'placeTeam', team: 0, stageId: '1' })
  const user = start({}, `#plan=${encodePlan(p, owned, { [placeable]: DREAMS })}`)
  await user.click(screen.getByRole('tab', { name: /Stages/ }))
  const slot = screen.getByRole('img', { name: /^Stage 1 slot 1: .*Whereabouts Should Dreams Rest S1/ })
  expect(slot.querySelector('.b-cone')).not.toBeNull()
  expect(document.querySelector('.pool .b-cone')).toBeNull()
})
