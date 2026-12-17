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

test('quick ticks in My characters all stick', async () => {
  const { act } = await import('@testing-library/react')
  render(<App />)
  const ff = screen.getByRole('button', { name: /^Firefly · Fire ·/ })
  const kafka = screen.getByRole('button', { name: /^Kafka ·/ })
  act(() => { ff.click(); kafka.click() })
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({ '1310': null, '1005': null })
})

test('own plan flags roster members you do not own', async () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster: ['1005', '1310'], friend: null, slots: { '1': ['1310'] }, route: {}, notes: {} }))
  const userEvent = (await import('@testing-library/user-event')).default
  render(<App />)
  await userEvent.setup().click(screen.getByRole('tab', { name: /Stages/ }))
  expect(screen.getByText('1 not owned by you')).toBeInTheDocument()
})

test('Next buttons walk Roster → Stages → Overview', async () => {
  const { default: userEvent } = await import('@testing-library/user-event')
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
  render(<App />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Next: Stages →' }))
  expect(screen.getByRole('tab', { name: '2 · Stages' })).toHaveAttribute('aria-selected', 'true')
  await user.click(screen.getByRole('button', { name: 'Next: Overview →' }))
  expect(screen.getByRole('tab', { name: '3 · Overview' })).toHaveAttribute('aria-selected', 'true')
})

test('footer link opens the feedback form', async () => {
  const { default: userEvent } = await import('@testing-library/user-event')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ enabled: true })))
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
  expect(await screen.findByRole('dialog', { name: 'Send feedback' })).toBeInTheDocument()
  vi.unstubAllGlobals()
})

test('preview characters are plannable with an empty box, and the empty-box hint still shows', async () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({}))
  const userEvent = (await import('@testing-library/user-event')).default
  render(<App />)
  expect(screen.getByText(/No characters yet/)).toBeInTheDocument()
  await userEvent.setup().click(screen.getByRole('button', { name: /^Ellen ·/ }))
  expect(screen.getByRole('tab', { name: '1 · Roster 1/24' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Ellen ·.*Not owned by you/ })).toBeNull()
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({})
})
