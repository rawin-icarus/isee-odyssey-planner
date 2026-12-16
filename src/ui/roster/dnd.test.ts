import { parseSpotId, rosterDropAction, spotId } from './dnd'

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
