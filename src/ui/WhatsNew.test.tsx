import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periods } from '../data/periods'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
import App from './App'
import { NEWS_ID } from './WhatsNew'

const news = () => screen.queryByRole('region', { name: "What's new" })
const badge = () => within(screen.getByRole('banner')).queryByText('NEW')
const picker = () => screen.getByRole('combobox', { name: 'Challenge period' })
const returning = () => localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
const visit = () => render(<App />)

test('a returning player sees the news once', async () => {
  returning()
  const first = visit()
  expect(news()).toHaveTextContent(/tap Change next to Trial characters on Roster/)
  expect(news()).toHaveTextContent(/tap any enemy on Roster or Stages/)
  expect(news()).toHaveTextContent(/won't add leaked beta enemies here, but you can build your own line-up of teams and enemies/)
  await userEvent.click(within(news()!).getByRole('button', { name: 'Got it' }))
  expect(news()).toBeNull()
  expect(badge()).toBeInTheDocument()
  first.unmount()
  visit()
  expect(news()).toBeNull()
})

test('someone who used the period dropdown before Custom had enemies gets the NEW badge again', () => {
  returning()
  localStorage.setItem('iop.periodMenuSeen.v1', 'true')
  visit()
  expect(badge()).toBeInTheDocument()
})

test('the footer opens the news again after it was closed, also for a first-time visitor', async () => {
  const user = userEvent.setup()
  localStorage.setItem('iop.newsSeen.v1', JSON.stringify(NEWS_ID))
  visit()
  expect(news()).toBeNull()
  await user.click(within(screen.getByRole('contentinfo')).getByRole('button', { name: "What's new" }))
  expect(news()).toBeInTheDocument()
  await user.click(within(news()!).getByRole('button', { name: 'Got it' }))
  expect(news()).toBeNull()
})

test('it keeps showing until it is closed', () => {
  returning()
  visit().unmount()
  visit()
  expect(news()).toBeInTheDocument()
})

test('the card only has Got it, and closing it stays on the real plan', async () => {
  returning()
  visit()
  expect(within(news()!).getAllByRole('button').map(b => b.textContent)).toEqual(['Got it'])
  await userEvent.click(within(news()!).getByRole('button', { name: 'Got it' }))
  expect(picker()).toHaveDisplayValue('Period 1')
})

test('a first-time visitor gets no news, now or on the next visit', () => {
  const first = visit()
  expect(news()).toBeNull()
  first.unmount()
  returning()
  visit()
  expect(news()).toBeNull()
})

test('opening the period dropdown clears the NEW badge for good', async () => {
  returning()
  const first = visit()
  expect(badge()).toBeInTheDocument()
  expect(picker().parentElement).toHaveClass('highlight')
  await userEvent.click(picker())
  expect(badge()).toBeNull()
  expect(picker().parentElement).not.toHaveClass('highlight')
  first.unmount()
  visit()
  expect(badge()).toBeNull()
})

test('a shared plan is not covered by news; it waits for the next visit', () => {
  returning()
  location.hash = `#plan=${encodePlan(emptyPlan(periods[0]), null)}`
  const first = visit()
  expect(news()).toBeNull()
  first.unmount()
  history.replaceState(null, '', '/')
  visit()
  expect(news()).toBeInTheDocument()
})

test('someone who closed the earlier card from the same day sees this one', () => {
  returning()
  localStorage.setItem('iop.newsSeen.v1', JSON.stringify('2026-12-19'))
  visit()
  expect(news()).toBeInTheDocument()
})
