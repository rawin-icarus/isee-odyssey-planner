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

test('tap to place lowers uses', async () => {
  const user = setup()
  await user.click(poolPortrait('kafka'))
  await user.click(slot('1', 0))
  expect(slot('1', 0)).toHaveAccessibleName(/kafka-name/)
  expect(poolPortrait('kafka').querySelector('.b-n')).toHaveTextContent('1')
})
test('tap a filled slot then another slot moves it', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(slot('1', 0))
  await user.click(slot('3', 2))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
  expect(slot('3', 2)).toHaveAccessibleName(/kafka-name/)
})
test('tap a filled slot then the pool clears it', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(slot('1', 0))
  await user.click(screen.getByRole('button', { name: 'Remove from stage' }))
  expect(slot('1', 0)).toHaveAccessibleName(/empty/)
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
  await user.click(within(card('7B')).getByRole('button', { name: 'Use this route' }))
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
