import { render, screen } from '@testing-library/react'
import type { Stage } from '../../data/types'
import RouteMap from './RouteMap'

const stages: Stage[] = [
  { id: '1', type: 'normal', slots: 4 },
  { id: '3', type: 'elite', slots: 4, enemy: { name: 'Argenti', icon: 'argenti.webp' } },
  { id: '10', type: 'boss', slots: 4, enemy: { name: 'Pom-Pom', icon: 'pom-pom.webp' } },
  { id: '9', type: 'elite', slots: 4, enemy: { name: 'No picture' } },
]

test('elite and boss nodes show the enemy picture inside their shape', () => {
  render(<RouteMap stages={stages} played={new Set(stages.map(s => s.id))} onGo={() => {}} />)
  const node = (id: string) => screen.getByRole('button', { name: `Go to stage ${id}` })
  expect(node('3').querySelector('img.foe-pic')).toHaveAttribute('src', '/enemies/argenti.webp')
  expect(node('10').querySelector('img.foe-pic')).toHaveAttribute('src', '/enemies/pom-pom.webp')
  expect(node('9').querySelector('img.foe-pic')).toBeNull()
  expect(node('1').querySelector('img.emblem')).not.toBeNull()
})

test('elite and boss pictures sit in same-size rounded squares, without the shape outline', () => {
  render(<RouteMap stages={stages} played={new Set(stages.map(s => s.id))} onGo={() => {}} />)
  for (const id of ['3', '10']) {
    const n = screen.getByRole('button', { name: `Go to stage ${id}` })
    expect(n).toHaveClass('pic-sq')
    expect(n.querySelector('svg')).toBeNull()
  }
  expect(screen.getByRole('button', { name: 'Go to stage 9' }).querySelector('svg')).not.toBeNull()
})
