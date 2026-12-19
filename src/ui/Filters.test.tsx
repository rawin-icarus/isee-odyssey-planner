import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import Filters, { applyFilter, noFilter } from './Filters'
import type { Character } from '../data/types'

const ch = (id: string, path: Character['path'], preview?: string): Character =>
  ({ id, name: id, rarity: 5, element: 'Fire', path, icon: '', ...(preview ? { preview } : {}) })

test('a path filter shows only when a released character has that path', () => {
  const { unmount } = render(<Filters value={noFilter} onChange={() => {}} characters={[ch('a', 'Harmony'), ch('b', 'Finality', '5.0')]} />)
  expect(screen.getByRole('button', { name: 'Filter Harmony' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Filter Finality' })).toBeNull()
  unmount()
  render(<Filters value={noFilter} onChange={() => {}} characters={[ch('a', 'Harmony'), ch('c', 'Finality')]} />)
  expect(screen.getByRole('button', { name: 'Filter Finality' })).toBeInTheDocument()
})

test('with the real catalog, Finality has no filter yet', () => {
  render(<Filters value={noFilter} onChange={() => {}} />)
  expect(screen.getByRole('button', { name: 'Filter Elation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Filter Finality' })).toBeNull()
})

test('the star filter keeps one rarity; tapping it again shows everyone', async () => {
  const chars: Character[] = [ch('five', 'Harmony'), { ...ch('four', 'Harmony'), rarity: 4 }]
  const List = () => {
    const [f, setF] = useState(noFilter)
    return <><Filters value={f} onChange={setF} characters={chars} /><output>{applyFilter(chars, f).map(c => c.id).join(',')}</output></>
  }
  render(<List />)
  const four = screen.getByRole('button', { name: 'Filter 4-star' })
  const five = screen.getByRole('button', { name: 'Filter 5-star' })
  await userEvent.click(four)
  expect(screen.getByRole('status')).toHaveTextContent(/^four$/)
  expect(four).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(five)
  expect(screen.getByRole('status')).toHaveTextContent(/^five$/)
  expect(four).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(five)
  expect(screen.getByRole('status')).toHaveTextContent('five,four')
})
