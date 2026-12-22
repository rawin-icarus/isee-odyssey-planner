import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { charsLink } from '../plan/charsLink'
import type { OwnedMap } from '../plan/storage'
import App from './App'
import { CharsOffer } from './CharsOffer'
import MyCharacters from './MyCharacters'

// Kafka 1005, Firefly 1310
const KAFKA = '1005', FF = '1310', HIMEKO = '1003'
const saved = () => JSON.parse(localStorage.getItem('iop.owned.v1') ?? 'null')
function open(link: OwnedMap, mine?: OwnedMap) {
  if (mine) localStorage.setItem('iop.owned.v1', JSON.stringify(mine))
  history.replaceState(null, '', charsLink(link, '/'))
  render(<App />)
  return userEvent.setup()
}
const button = (name: string) => screen.getByRole('button', { name })
const names = () => screen.getAllByRole('dialog').map(d => d.getAttribute('aria-labelledby'))

test('the paths of one character count as one', () => {
  render(<CharsOffer owned={null} incoming={{ '1001': 6, '1224': 2, '1310': 0 }} unknown={0} onSave={() => {}} onCancel={() => {}} />)
  expect(screen.getByText('Add these 2 characters to this device?')).toBeInTheDocument()
})

test('empty device: one add button, nothing saved before it', async () => {
  const user = open({ [KAFKA]: 0, [FF]: null })
  expect(names()).toEqual(['chars-title'])
  expect(screen.getByText('Add these 2 characters to this device?')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Replace/ })).toBeNull()
  expect(saved()).toBeNull()
  await user.click(button('Add 2 characters'))
  expect(saved()).toEqual({ [KAFKA]: 0, [FF]: null })
  expect(screen.getByText('Characters saved.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(location.hash).toBe('')
})
test('add and update keeps extras and known Eidolons', async () => {
  const user = open({ [KAFKA]: 2, [FF]: null }, { [KAFKA]: 0, [HIMEKO]: 1 })
  expect(screen.getByText('You have 2 ticked here. 1 new, 1 Eidolon change, 1 not in the link.')).toBeInTheDocument()
  await user.click(button('Add and update'))
  expect(saved()).toEqual({ [KAFKA]: 2, [HIMEKO]: 1, [FF]: null })
})
test('replace matches the link', async () => {
  const user = open({ [FF]: 1 }, { [KAFKA]: 0 })
  await user.click(button('Replace (removes 1)'))
  expect(saved()).toEqual({ [FF]: 1 })
})
test('no replace button when it would remove nothing', () => {
  open({ [KAFKA]: 0, [FF]: 1 }, { [KAFKA]: 0 })
  expect(button('Add and update')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Replace/ })).toBeNull()
})
test('same list: only Close', async () => {
  const user = open({ [KAFKA]: 0 }, { [KAFKA]: 0 })
  expect(screen.getByText('This device already has all of these.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^(Add|Replace) / })).toBeNull()
  await user.click(button('Close'))
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('this device has more: no pointless add, replace still offered', () => {
  open({ [KAFKA]: 0 }, { [KAFKA]: 0, [FF]: 1 })
  expect(screen.getByText('This device already has all of these, plus 1 not in the link.')).toBeInTheDocument()
  expect(button('Replace (removes 1)')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add and/ })).toBeNull()
})
test('unknown characters are counted', () => {
  open({ [KAFKA]: 0, 'x-new': 1 })
  expect(screen.getByText('1 not recognised (newer than our data).')).toBeInTheDocument()
})
test('cancel and Escape save nothing; a first visit then gets My characters', async () => {
  const user = open({ [KAFKA]: 0 })
  await user.keyboard('{Escape}')
  expect(saved()).toBeNull()
  expect(location.hash).toBe('')
  expect(names()).toEqual(['mychars-title'])
})
test('cancel on a returning device just closes', async () => {
  const user = open({ [FF]: 0 }, { [KAFKA]: 0 })
  expect(screen.queryByLabelText("What's new")).toBeNull()
  await user.click(button('Cancel'))
  expect(saved()).toEqual({ [KAFKA]: 0 })
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('broken link says so and changes nothing', () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ [KAFKA]: 0 }))
  history.replaceState(null, '', '/#chars=zzz')
  render(<App />)
  expect(screen.getByText('This characters link is broken or from a newer version.')).toBeInTheDocument()
  expect(saved()).toEqual({ [KAFKA]: 0 })
  expect(location.hash).toBe('')
})
test('a link opened while the site is already open asks too, on its own', () => {
  render(<App />)
  expect(names()).toEqual(['mychars-title'])
  history.replaceState(null, '', charsLink({ [KAFKA]: 0 }, '/'))
  act(() => { window.dispatchEvent(new Event('hashchange')) })
  expect(names()).toEqual(['chars-title'])
})

function setupMine(owned: OwnedMap) {
  const setOwned = vi.fn()
  const user = userEvent.setup()
  render(<MyCharacters owned={owned} setOwned={setOwned} onClose={() => {}} />)
  return { setOwned, user }
}
test('pasting the link in the import box asks the same question', async () => {
  const { setOwned, user } = setupMine({ [KAFKA]: 0 })
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste(charsLink({ [FF]: 2 }, 'https://site.test/'))
  expect(screen.getByText('You have 1 ticked here. 1 new, 1 not in the link.')).toBeInTheDocument()
  await user.click(button('Add and update'))
  expect(setOwned).toHaveBeenCalledWith({ [KAFKA]: 0, [FF]: 2 })
})
test('pasting a broken link shows the error', async () => {
  const { user } = setupMine({})
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste('https://site.test/#chars=zzz')
  expect(screen.getByRole('alert')).toHaveTextContent('This characters link is broken or from a newer version.')
})
test('copy button copies the link', async () => {
  const { user } = setupMine({ [KAFKA]: 3 })
  await user.click(button('Copy link for another device'))
  expect(await navigator.clipboard.readText()).toBe(charsLink({ [KAFKA]: 3 }, `${location.origin}/`))
})
test('blocked copy shows the link to copy by hand', async () => {
  const { user } = setupMine({ [KAFKA]: 3 })
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'))
  await user.click(button('Copy link for another device'))
  expect(await screen.findByLabelText('Characters link')).toHaveValue(charsLink({ [KAFKA]: 3 }, `${location.origin}/`))
})
test('nothing ticked: no link to copy', () => {
  setupMine({})
  expect(button('Copy link for another device')).toBeDisabled()
})
