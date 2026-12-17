import { render, screen } from '@testing-library/react'
import { fx } from '../test/fixtures'
import Portrait from './Portrait'

test('portrait label and badges', () => {
  render(<Portrait id="ff" char={fx.catalog.get('ff')} usesLeft={1} fortune eidolon={2} />)
  const el = screen.getByLabelText('ff-name · Fire · Destruction')
  expect(el.querySelector('.b-up.fortune')).not.toBeNull()
  expect(screen.getByText('1')).toBeInTheDocument()
  expect(screen.getByText('E2')).toBeInTheDocument()
})
test('trial, friend and fairwind markers', () => {
  render(<Portrait id="sw999" char={fx.catalog.get('sw999')} trial friend fairwind />)
  expect(screen.getByLabelText(/sw999-name/).querySelector('.b-up.fairwind')).not.toBeNull()
  expect(screen.getByText('T')).toBeInTheDocument()
  expect(screen.getByText('F')).toBeInTheDocument()
})
test('reason and warning join the label', () => {
  render(<Portrait id="danheng" char={fx.catalog.get('danheng')} dimmed reason="Imaginary is banned" warning="Used 3 times (max 2)" />)
  const el = screen.getByLabelText('danheng-name · Imaginary · Destruction · Imaginary is banned · Used 3 times (max 2)')
  expect(el).toHaveClass('dimmed')
  expect(screen.getByText('!')).toBeInTheDocument()
})
test('unknown portrait', () => {
  render(<Portrait id="ghost" char={undefined} />)
  expect(screen.getByLabelText('Unknown character (id ghost)')).toBeInTheDocument()
})

test('Fortune and Fairwind show a corner badge, not a border', () => {
  const { container } = render(<><Portrait id="kafka" char={fx.catalog.get('kafka')} fortune /><Portrait id="sw999" char={fx.catalog.get('sw999')} fairwind /></>)
  expect(container.querySelector('.b-up.fortune')).toHaveTextContent('▲')
  expect(container.querySelector('.b-up.fairwind')).toHaveTextContent('▲')
  expect(container.querySelector('.portrait.fortune, .portrait.fairwind')).toBeNull()
})

const preview = { id: 'pre-x', name: 'Astra Yao', rarity: 5 as const, element: 'Quantum' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }

test('preview character: 4.8 chip, preview label, initials instead of an icon', () => {
  render(<Portrait id="pre-x" char={preview} />)
  const el = screen.getByLabelText('Astra Yao · Quantum · Harmony · Coming in 4.8 (preview)')
  expect(el.querySelector('.b-pre')).toHaveTextContent('4.8')
  expect(el.querySelector('img')).toBeNull()
  expect(el.querySelector('.ini')).toHaveTextContent('AY')
})
test('preview character as the friend pick shows F, not the chip, and keeps the preview label', () => {
  render(<Portrait id="pre-x" char={preview} friend />)
  const el = screen.getByLabelText(/Coming in 4\.8 \(preview\)/)
  expect(el.querySelector('.b-f')).not.toBeNull()
  expect(el.querySelector('.b-pre')).toBeNull()
})
