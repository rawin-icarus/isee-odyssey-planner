import { render, screen, within } from '@testing-library/react'
import App from './App'

test('renders the app title', () => {
  render(<App />)
  expect(screen.getByText("Isee's Odyssey Planner")).toBeInTheDocument()
})

test('header shows bans and roster count', () => {
  render(<App />)
  const header = within(screen.getByRole('banner'))
  expect(header.getByRole('tab', { name: '1 · Roster 0/24' })).toBeInTheDocument()
  expect(header.getByText('Imaginary')).toBeInTheDocument()
  expect(header.getByText('The Hunt')).toBeInTheDocument()
  expect(header.getByText('PREVIEW')).toBeInTheDocument()
  expect(screen.getByText(/Unofficial fan tool\. Not affiliated with HoYoverse\. Game assets © HoYoverse\./)).toBeInTheDocument()
})

test('tabs switch the visible panel', async () => {
  const { default: userEvent } = await import('@testing-library/user-event')
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: '3 · Overview' }))
  expect(screen.getByRole('tab', { name: '3 · Overview' })).toHaveAttribute('aria-selected', 'true')
})
