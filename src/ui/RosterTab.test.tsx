import { render, screen } from '@testing-library/react'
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
  expect(screen.getByText('F', { selector: '.b-f' })).toBeInTheDocument()
  expect(screen.getByText('1/24')).toBeInTheDocument()
})
test('trial owned appears once', () => {
  setup(['robin', 'kafka'])
  expect(screen.getAllByRole('button', { name: /^robin-name/ })).toHaveLength(1)
})

test('roster members you do not own are shown, marked and removable', async () => {
  const user = setup(['danheng'], fxPlan({ roster: ['kafka', 'gone999'] }))
  const kafka = screen.getByRole('button', { name: /^kafka-name.*Not owned by you/ })
  expect(screen.getByRole('button', { name: /Unknown character \(id gone999\)/ })).toBeInTheDocument()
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
test('friend pick gets an Eidolon picker that shows on the portrait', async () => {
  const user = setup([], fxPlan({ friend: 'kafka' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Eidolon for friend kafka-name' }), 'E3')
  expect(screen.getByText('E3', { selector: '.b-e' })).toBeInTheDocument()
})
