import { render, screen } from '@testing-library/react'
import ErrorBoundary from './ErrorBoundary'

function Boom(): never { throw new Error('boom') }

test('shows a message instead of a white screen', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<ErrorBoundary><Boom /></ErrorBoundary>)
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong loading the planner.')
  expect(screen.getByRole('button', { name: 'Clear saved plans and reload' })).toBeInTheDocument()
  spy.mockRestore()
})
