import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../data/periods'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
import { loadPlan, savePlan } from '../plan/storage'
import { fx, fxIds, fxPlan, withSlots } from '../test/fixtures'
import { Harness, ownedOf } from '../test/harness'
import App from './App'
import OverviewTab from './OverviewTab'

const p1 = periods.find(p => p.id === 'p1')!

function setupOverview(initial = withSlots(fxPlan({ roster: fxIds(4) }), { '1': fxIds(4) })) {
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

test('copy link', async () => {
  const user = setupOverview()
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(screen.getByRole('button', { name: 'Copy share link' }))
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#plan='))
  expect(await screen.findByText('Link copied', { selector: '.toast' })).toBeInTheDocument()
})

const sharedPlan = () => ({ ...emptyPlan(p1), roster: ['1310', '1005'], slots: { ...emptyPlan(p1).slots, '1': ['1310', '1005', null, null] } })

test('shared plan banner and save', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  const shared = sharedPlan()
  window.location.hash = '#plan=' + encodePlan(shared)
  render(<App />)
  expect(screen.getByText('Viewing a shared plan')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save as my plan' }))
  expect(loadPlan(p1)).toEqual(shared)
  expect(window.location.hash).toBe('')
  expect(screen.queryByText('Viewing a shared plan')).toBeNull()
})

test('back to my plan keeps the own plan', async () => {
  localStorage.setItem('iop.owned.v1', '{}')
  const own = { ...emptyPlan(p1), roster: ['1408'] }
  savePlan(own)
  window.location.hash = '#plan=' + encodePlan(sharedPlan())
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
  const shared = { ...sharedPlan(), roster: ['1004'], slots: { ...emptyPlan(p1).slots, '1': ['1004', null, null, null] } }
  window.location.hash = '#plan=' + encodePlan(shared)
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: '2 · Stages' }))
  expect(screen.getByRole('button', { name: /^Stage 1 slot 1: Welt/ })).toHaveAccessibleName(/Imaginary is banned/)
  expect(screen.getByRole('button', { name: /^Stage 1 slot 1: Welt/ })).toHaveAccessibleName(/You don't own this character/)
})
