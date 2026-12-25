import type { Active, Over } from '@dnd-kit/core'
import { fx, fxPlan } from '../../test/fixtures'
import { dragAnnouncements } from '../dragAnnouncements'
import { parseSpotId, rosterDragNames, rosterDropAction, spotId } from './dnd'

test('spot ids round-trip', () => {
  expect(parseSpotId(spotId({ team: 2, spot: 1 }))).toEqual({ team: 2, spot: 1 })
  expect(parseSpotId('slot:1:0')).toBeNull()
})
test('rosterDropAction maps drops to actions', () => {
  expect(rosterDropAction({ charId: 'kafka' }, 'spot:2:1')).toEqual({ type: 'swapIntoTeam', charId: 'kafka', team: 2, spot: 1 })
  expect(rosterDropAction({ charId: 'kafka', fromSpot: { team: 0, spot: 0 } }, 'spot:1:3'))
    .toEqual({ type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 1, spot: 3 } })
  expect(rosterDropAction({ charId: 'kafka', fromSpot: { team: 0, spot: 0 } }, 'roster-grid')).toEqual({ type: 'toggleRoster', charId: 'kafka' })
  expect(rosterDropAction({ charId: 'kafka' }, 'roster-grid')).toBeNull()
  expect(rosterDropAction({ charId: 'kafka' }, 'elsewhere')).toBeNull()
})

test('screen readers hear names, teams and who is there, never ids', () => {
  const plan = fxPlan({ roster: ['kafka'] })
  const at = (id: string) => ({ id }) as Over
  const drag = (charId: string) => ({ data: { current: { charId } } }) as unknown as Active
  const say = rosterDragNames(plan, fx.catalog, fx.period)
  expect(say.what(drag('kafka'))).toBe('kafka-name')
  expect(say.where(at('spot:0:0'))).toBe('Team 1 spot 1, kafka-name')
  expect(say.where(at('spot:1:2'))).toBe('Team 2 spot 3, empty')
  expect(say.where(at('roster-grid'))).toBe('your characters')
  const withExtras = { ...plan, teams: [...plan.teams, [null, null, null, null], [null, null, null, null]] }
  expect(rosterDragNames(withExtras, fx.catalog, fx.period).where(at('spot:7:0'))).toBe('Extras spot 5, empty')
})
test('each step of a drag is one plain sentence', () => {
  const a = dragAnnouncements({ what: () => 'Kafka', where: () => 'Team 1 spot 1, empty' })
  const active = {} as Active, over = {} as Over
  expect(a.onDragStart({ active })).toBe('Picked up Kafka.')
  expect(a.onDragOver({ active, over })).toBe('Kafka is over Team 1 spot 1, empty.')
  expect(a.onDragOver({ active, over: null })).toBe('Kafka is not over a place to drop.')
  expect(a.onDragEnd({ active, over })).toBe('Dropped Kafka on Team 1 spot 1, empty.')
  expect(a.onDragEnd({ active, over: null })).toBe('Dropped Kafka. Nothing changed.')
  expect(a.onDragCancel({ active, over: null })).toBe('Cancelled. Kafka was not moved.')
})
