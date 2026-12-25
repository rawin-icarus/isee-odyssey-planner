import { render, screen, within } from '@testing-library/react'
import App from './App'

// A made-up upcoming character, so patch days (which delete the real ones) don't break these tests.
vi.mock('../data/characters.manual.json', () => ({
  default: [{ id: 'pre-new', name: 'Newcomer', rarity: 5, element: 'Ice', path: 'Destruction', icon: '', preview: '9.9' }],
}))

test('header shows bans and roster count', () => {
  render(<App />)
  const header = within(screen.getByRole('banner'))
  expect(header.getByRole('tab', { name: '1 · Roster 0/24' })).toBeInTheDocument()
  expect(header.getByText('Imaginary')).toBeInTheDocument()
  expect(header.getByText('The Hunt')).toBeInTheDocument()
  expect(header.getByText('PREVIEW')).toBeInTheDocument()
  expect(screen.getByText(/Unofficial fan tool\. Not affiliated with HoYoverse\. Game assets © HoYoverse\./)).toBeInTheDocument()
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
  await userEvent.setup().click(screen.getByRole('button', { name: /^Newcomer ·/ }))
  expect(screen.getByRole('tab', { name: '1 · Roster 1/24' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Newcomer ·.*Not owned by you/ })).toBeNull()
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({})
})

test('a character that an import removes gets their Eidolon back when ticked again', async () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 4, '1310': 1 }))
  const user = (await import('@testing-library/user-event')).default.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'My characters' }))
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste(JSON.stringify({ retcode: 0, data: { avatar_list: [{ id: 1310, rank: 1, equip: {} }] } }))
  await user.click(screen.getByRole('button', { name: 'Replace' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Kafka ·/ }))
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({ '1005': 4, '1310': 1 })
})

describe('a link opened in a tab that already has the planner', () => {
  const real = window.location
  const reload = vi.fn()
  const goTo = async (hash: string) => {
    const { act } = await import('@testing-library/react')
    Object.defineProperty(window, 'location', { configurable: true, value: { hash, reload, origin: real.origin, pathname: '/', search: '' } })
    act(() => { window.dispatchEvent(new HashChangeEvent('hashchange')) })
  }
  beforeEach(() => { reload.mockClear(); render(<App />) })
  afterEach(() => Object.defineProperty(window, 'location', { configurable: true, value: real }))

  test('a plan link loads the page again, like a short link does', async () => {
    await goTo('#plan=abc')
    expect(reload).toHaveBeenCalledOnce()
  })
  test('going Back from a plan link does too, so your own plan returns', async () => {
    await goTo('')
    expect(reload).toHaveBeenCalledOnce()
  })
  test('a characters link still asks its question without a reload', async () => {
    const { charsLink } = await import('../plan/charsLink')
    await goTo(new URL(charsLink({ '1310': 2 }, 'https://x.test/')).hash)
    expect(screen.getByRole('dialog', { name: /Add this 1 character/ })).toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
  })
})

describe('pop-ups keep the keyboard inside', () => {
  test('My characters takes focus, switches off the page behind it and gives focus back', async () => {
    localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
    const user = (await import('@testing-library/user-event')).default.setup()
    render(<App />)
    const open = screen.getByRole('button', { name: 'My characters' })
    await user.click(open)
    expect(screen.getByRole('dialog', { name: 'My characters' })).toHaveFocus()
    expect(open.closest('[inert]')).not.toBeNull()
    expect(document.querySelector('main')).toHaveAttribute('inert')
    await user.keyboard('{Escape}')
    expect(document.querySelector('[inert]')).toBeNull()
    expect(open).toHaveFocus()
  })
  test('the feedback form keeps focus in its text box, and gives it back on closing', async () => {
    const user = (await import('@testing-library/user-event')).default.setup()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ enabled: true })))
    localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
    render(<App />)
    const open = screen.getByRole('button', { name: 'Send feedback' })
    await user.click(open)
    expect(screen.getByRole('textbox', { name: /What happened/ })).toHaveFocus()
    expect(open.closest('[inert]')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(open).toHaveFocus()
    vi.unstubAllGlobals()
  })
})

test('an info button explains PREVIEW, and is gone on Custom bans', async () => {
  const { default: userEvent } = await import('@testing-library/user-event')
  render(<App />)
  const info = screen.getByRole('button', { name: 'What preview means' })
  expect(info).toHaveAccessibleDescription('Preview: enemies and rules may change before 5.0.')
  await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Challenge period' }), 'custom')
  expect(screen.queryByRole('button', { name: 'What preview means' })).toBeNull()
})
