import { render, screen } from '@testing-library/react'
import Filters, { noFilter } from './Filters'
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
