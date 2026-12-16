import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Period } from '../../data/types'
import { fx, fxIds, fxPlan, withSlots } from '../../test/fixtures'
import { Harness, ownedOf } from '../../test/harness'
import StagesTab from './StagesTab'

function setup(initial = fxPlan({ roster: ['kafka', 'ff', ...fxIds(4)] }), period: Period = fx.period) {
  render(
    <Harness owned={ownedOf(['kafka', 'ff', ...fxIds(4)])} initial={initial}>
      {api => <StagesTab period={period} catalog={fx.catalog} allCharacters={fx.chars} {...api} />}
    </Harness>,
  )
  return userEvent.setup()
}
const pool = () => within(screen.getByRole('region', { name: 'Roster pool' }))
const poolPortrait = (id: string) => pool().getByRole('button', { name: new RegExp(`^${id}-name`) })
const slot = (stage: string, i: number) => screen.getByRole('button', { name: new RegExp(`^Stage ${stage} slot ${i + 1}\\b`) })
const card = (stage: string) => document.getElementById(`stage-${stage}`)!
const selectStage = (stage: string) => screen.getByRole('button', { name: `Select stage ${stage}` })

test('tap to place lowers uses', async () => {
  const user = setup()
  await user.click(poolPortrait('kafka'))
  await user.click(slot('1', 0))
  expect(slot('1', 0)).toHaveAccessibleName(/kafka-name/)
  expect(poolPortrait('kafka').querySelector('.b-n')).toHaveTextContent('1')
})
test('clicking a placed character takes it out of the stage', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(slot('1', 0))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
  expect(poolPortrait('kafka').querySelector('.b-n')).toHaveTextContent('2')
  expect(screen.queryByRole('button', { name: 'Remove from stage' })).toBeNull()
})
test('clicking a placed character removes it while a stage is selected too', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'] }))
  await user.click(selectStage('1'))
  await user.click(slot('1', 0))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
  expect(card('1')).toHaveClass('active')
})
test('no uses left is blocked with reason', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'], '2': ['kafka'] }))
  await user.click(poolPortrait('kafka'))
  await user.click(slot('3', 0))
  expect(await screen.findByText('No uses left', { selector: '.toast' })).toBeInTheDocument()
  expect(slot('3', 0)).toHaveAccessibleName(/empty/)
})
test('same char twice blocked', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(poolPortrait('kafka'))
  await user.click(slot('1', 1))
  expect(await screen.findByText('Already in this stage', { selector: '.toast' })).toBeInTheDocument()
})
test('route switch dims and recounts', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'], '2': ['kafka'], '7B': ['kafka'] }))
  expect(card('7B')).toHaveClass('off')
  await user.click(selectStage('7B'))
  expect(card('7A')).toHaveClass('off')
  expect(card('7B')).not.toHaveClass('off')
  expect(poolPortrait('kafka').querySelector('.b-n')).toHaveTextContent('-1')
  expect(poolPortrait('kafka')).toHaveAccessibleName(/Used 3 times \(max 2\)/)
})
test('status strip', () => {
  setup(withSlots(fxPlan({ roster: fxIds(5) }), { '1': ['c01', 'c02', 'c03', 'c04'] }))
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

test('not-owned is counted apart from problems', () => {
  render(
    <Harness owned={{}} initial={withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] })}>
      {api => <StagesTab period={fx.period} catalog={fx.catalog} allCharacters={fx.chars} {...api}
        problems={[{ kind: 'notOwned', charId: 'kafka', message: "You don't own this character" }]} />}
    </Harness>,
  )
  expect(screen.getByText('1 not owned by you')).toBeInTheDocument()
  expect(screen.queryByText(/problem/)).toBeNull()
})

test('rejected placement marks the target slot', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'], '2': ['kafka'] }))
  await user.click(poolPortrait('kafka'))
  await user.click(slot('3', 0))
  expect(slot('3', 0).closest('.slot')).toHaveClass('reject')
})


test('select a stage, then each character tap fills its next empty slot', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  expect(card('1')).toHaveClass('active')
  await user.click(poolPortrait('kafka'))
  await user.click(poolPortrait('ff'))
  expect(slot('1', 0)).toHaveAccessibleName(/kafka-name/)
  expect(slot('1', 1)).toHaveAccessibleName(/ff-name/)
  expect(card('1')).toHaveClass('active')
})

test('a full stage hands the highlight to the next stage', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  for (const id of ['kafka', 'ff', 'c01', 'c02']) await user.click(poolPortrait(id))
  expect(card('1')).not.toHaveClass('active')
  expect(card('2')).toHaveClass('active')
  await user.click(poolPortrait('kafka'))
  expect(slot('2', 0)).toHaveAccessibleName(/kafka-name/)
})

test('selecting the active stage again turns it off', async () => {
  const user = setup()
  await user.click(selectStage('3'))
  await user.click(selectStage('3'))
  expect(card('3')).not.toHaveClass('active')
  await user.click(poolPortrait('kafka'))
  expect(slot('3', 0)).toHaveAccessibleName(/empty/)
})

test('a rule break while a stage is selected is refused with the reason', async () => {
  const user = setup()
  await user.click(selectStage('1'))
  await user.click(poolPortrait('kafka'))
  await user.click(poolPortrait('kafka'))
  expect(await screen.findByText('Already in this stage', { selector: '.toast' })).toBeInTheDocument()
  expect(slot('1', 1)).toHaveAccessibleName(/empty/)
})

test("normal waves show the game's enemy emblem on the card and the route map", () => {
  setup()
  expect(card('1').querySelector('.foe img')).toHaveAttribute('src', '/icons/normal-wave.png')
  expect(screen.getByRole('button', { name: 'Go to stage 1' }).querySelector('img')).toHaveAttribute('src', '/icons/normal-wave.png')
})

test('characters with no uses left stay recognisable (lighter dim than banned)', () => {
  setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'], '2': ['kafka'] }))
  const p = poolPortrait('kafka').querySelector('.portrait')!
  expect(p).toHaveClass('used-up')
  expect(p).not.toHaveClass('dimmed')
})

test('a character picked before selecting a stage does not block filling it', async () => {
  const user = setup()
  await user.click(poolPortrait('ff'))
  await user.click(selectStage('1'))
  await user.click(poolPortrait('kafka'))
  expect(slot('1', 0)).toHaveAccessibleName(/kafka-name/)
})

test('clicking anywhere on the other route card switches to it and selects it', async () => {
  const user = setup()
  await user.click(card('7B').querySelector('.slots')!)
  expect(card('7B')).not.toHaveClass('off')
  expect(card('7A')).toHaveClass('off')
  expect(card('7B')).toHaveClass('active')
  expect(within(card('7B')).queryByRole('button', { name: 'Use this route' })).toBeNull()
})

test('Clear stages asks first, then empties every stage', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'], '2': ['kafka'] }))
  const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await user.click(screen.getByRole('button', { name: 'Clear stages' }))
  expect(card('1').querySelector('.slot .portrait')).not.toBeNull()
  await user.click(screen.getByRole('button', { name: 'Clear stages' }))
  expect(ask).toHaveBeenCalledTimes(2)
  expect(card('1').querySelector('.slot .portrait')).toBeNull()
  expect(card('2').querySelector('.slot .portrait')).toBeNull()
  ask.mockRestore()
})

test('filled stages show a team drag handle and no Copy to… button', () => {
  setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  expect(within(card('1')).getByRole('button', { name: "Drag stage 1's team to another stage" })).toBeInTheDocument()
  expect(within(card('2')).queryByRole('button', { name: /team to another stage/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /Copy team/ })).toBeNull()
})

test('pool shows team rows', () => {
  setup(fxPlan({ roster: ['kafka', 'ff'] }))
  expect(within(pool().getByRole('group', { name: 'Team 1' })).getByRole('button', { name: /^kafka-name/ })).toBeInTheDocument()
})
test('tap a team, then tap a stage card, places it', async () => {
  const user = setup(fxPlan({ roster: ['kafka', 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('3'))
  expect(screen.getByRole('button', { name: /^Stage 3 slot 1: kafka-name/ })).toBeInTheDocument()
  expect(screen.getByText('Placed Team 1 on Stage 3')).toBeInTheDocument()
})
test('tap a team, then tap a filled slot, places the team instead of removing', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01'] }), { '2': ['c01'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(slot('2', 0))
  expect(screen.getByRole('button', { name: /^Stage 2 slot 1: kafka-name/ })).toBeInTheDocument()
})
test('used-up member leaves an outlined gap and is named', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': [null, 'ff'], '2': [null, 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('4'))
  expect(screen.getByRole('button', { name: 'Stage 4 slot 2, empty' }).closest('.slot')).toHaveClass('gap')
  expect(screen.getByText('Placed Team 1 on Stage 4 · ff-name: No uses left')).toBeInTheDocument()
})
test('without a selected team, clicking a placed character still removes it', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(slot('1', 0))
  expect(screen.getByRole('button', { name: 'Stage 1 slot 1, empty' })).toBeInTheDocument()
})
test('a placed team fills in with a stagger', async () => {
  const user = setup(fxPlan({ roster: ['kafka', 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(selectStage('5'))
  expect(slot('5', 1).closest('.slot')).toHaveClass('team-in')
  expect((slot('5', 1).closest('.slot') as HTMLElement).style.getPropertyValue('--i')).toBe('1')
})
