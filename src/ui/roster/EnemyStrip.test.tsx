import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Stage } from '../../data/types'
import EnemyStrip from './EnemyStrip'

const stages: Stage[] = [
  { id: '1', type: 'normal', slots: 4 },
  { id: '3', type: 'elite', slots: 4, enemy: { name: 'Argenti', icon: 'argenti.webp' } },
  { id: '10', type: 'boss', slots: 4, enemy: { name: 'Pom-Pom', icon: 'pom-pom.webp', weaknesses: ['Fire', 'Lightning'], resistances: { Ice: 20, Wind: 40 } } },
]
const item = (name: RegExp) => screen.getByRole('button', { name })

test('shows every stage in order with its number', () => {
  render(<EnemyStrip stages={stages} />)
  const list = screen.getByRole('list', { name: 'Enemies by stage' })
  expect(within(list).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual([
    'Stage 1: Normal wave', 'Stage 3: Argenti, elite', 'Stage 10: Pom-Pom, boss',
  ])
})

test('the card lists weaknesses and resistances when they are known', () => {
  render(<EnemyStrip stages={stages} />)
  expect(item(/Pom-Pom/)).toHaveAccessibleDescription(/Pom-Pom.*Weak.*Fire.*Lightning.*Resist.*Ice.*20%.*Wind.*40%/)
})

test('the card leaves out weaknesses and resistances that are not known', () => {
  render(<EnemyStrip stages={stages} />)
  expect(item(/Argenti/)).toHaveAccessibleDescription(/Argenti/)
  expect(item(/Argenti/)).not.toHaveAccessibleDescription(/Weak|Resist/)
})

const openCards = () => [...document.querySelectorAll('li.open b')].map(b => b.textContent)

test('a tap opens the card, another enemy replaces it, tapping elsewhere closes it', async () => {
  const user = userEvent.setup()
  render(<><EnemyStrip stages={stages} /><p>elsewhere</p></>)
  const tap = (el: Element) => user.pointer({ keys: '[TouchA]', target: el })
  await tap(item(/Pom-Pom/))
  expect(openCards()).toEqual(['Pom-Pom'])
  await tap(item(/Argenti/))
  expect(openCards()).toEqual(['Argenti'])
  await tap(screen.getByText('elsewhere'))
  expect(openCards()).toEqual([])
})

test('hovering opens the card and leaving closes it; Escape closes it too', async () => {
  const user = userEvent.setup()
  render(<EnemyStrip stages={stages} />)
  await user.hover(item(/Pom-Pom/))
  expect(openCards()).toEqual(['Pom-Pom'])
  await user.unhover(item(/Pom-Pom/))
  expect(openCards()).toEqual([])
  await user.click(item(/Argenti/))
  await user.keyboard('{Escape}')
  expect(openCards()).toEqual([])
})

test('unconfirmed values say so, but only on cards that have values', () => {
  render(<EnemyStrip stages={stages} unconfirmed />)
  expect(item(/Pom-Pom/)).toHaveAccessibleDescription(/Usual values, may differ in this mode/)
  expect(item(/Argenti/)).not.toHaveAccessibleDescription(/Usual values/)
})
