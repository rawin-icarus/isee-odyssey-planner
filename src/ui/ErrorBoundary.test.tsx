import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ErrorBoundary from './ErrorBoundary'

function Boom(): never { throw new Error('boom') }

const real = window.location
const reload = vi.fn()
beforeEach(() => {
  reload.mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.defineProperty(window, 'location', { configurable: true, value: { hash: '#plan=bad', reload } })
  localStorage.setItem('iop.plan.v1.p1', 'mine')
  localStorage.setItem('iop.owned.v1', 'box')
  render(<ErrorBoundary><Boom /></ErrorBoundary>)
})
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: real })
  vi.restoreAllMocks()
})

test('shows a message instead of a white screen', () => {
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong loading the planner.')
})

test('Reload drops the link and keeps saved plans', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(window.location.hash).toBe('')
  expect(reload).toHaveBeenCalledOnce()
  expect(localStorage.getItem('iop.plan.v1.p1')).toBe('mine')
})

test('clearing saved plans asks first, and keeps your characters', async () => {
  const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const clear = screen.getByRole('button', { name: 'Clear saved plans' })
  await userEvent.click(clear)
  expect(localStorage.getItem('iop.plan.v1.p1')).toBe('mine')
  expect(reload).not.toHaveBeenCalled()
  await userEvent.click(clear)
  expect(ask).toHaveBeenCalledTimes(2)
  expect(localStorage.getItem('iop.plan.v1.p1')).toBeNull()
  expect(localStorage.getItem('iop.owned.v1')).toBe('box')
  expect(reload).toHaveBeenCalledOnce()
})
