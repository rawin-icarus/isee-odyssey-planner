import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

describe('enemy card', () => {
  const withFacts = stages.map(s => (s.id === '10' ? { ...s, enemy: { ...s.enemy!, weaknesses: ['Fire' as const], resistances: { Ice: 20 } } } : s))
  const setup = (onGo = () => {}) => {
    render(<RouteMap stages={withFacts} played={new Set(withFacts.map(s => s.id))} unconfirmed onGo={onGo} />)
    return { user: userEvent.setup(), boss: screen.getByRole('button', { name: 'Go to stage 10' }) }
  }

  test('hovering a stage shows its enemy, and leaving hides it', async () => {
    const { user, boss } = setup()
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.hover(boss)
    expect(boss).toHaveAccessibleDescription(/Pom-Pom.*Weak.*Fire.*Resist.*Ice.*20%.*Usual values/)
    await user.unhover(boss)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  test('keyboard focus shows it, Escape hides it, and a click still goes to the stage', async () => {
    const onGo = vi.fn()
    const { user, boss } = setup(onGo)
    await user.tab()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Stage 1')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.click(boss)
    expect(onGo).toHaveBeenCalledWith('10')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
