import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { allCharacters } from '../data/catalog'
import sampleJson from '../import/__fixtures__/avatar-info.sample.json'
import { saveOwned, type OwnedMap } from '../plan/storage'
import MyCharacters from './MyCharacters'

const sample = JSON.stringify(sampleJson)

function setup(owned: OwnedMap | null = {}) {
  const setOwned = vi.fn()
  const onClose = vi.fn()
  render(<MyCharacters owned={owned} setOwned={setOwned} onClose={onClose} />)
  return { setOwned, onClose, user: userEvent.setup() }
}

test('click toggles owned', async () => {
  const { setOwned, user } = setup({})
  await user.click(screen.getByRole('button', { name: /^Firefly · Fire ·/ }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': null })
})
test('unticking keeps the rest', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await user.click(screen.getByRole('button', { name: /^Firefly · Fire ·/ }))
  expect(setOwned).toHaveBeenCalledWith({ '1005': 0 })
})
test('search filters the grid', async () => {
  const { user } = setup({})
  await user.type(screen.getByPlaceholderText('Search characters…'), 'firef')
  expect(screen.getByRole('button', { name: /^Firefly · Fire ·/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Kafka ·/ })).toBeNull()
})
test('paste shows diff then replaces', async () => {
  const { setOwned, user } = setup({ '1005': 0 })
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste(sample)
  expect(screen.getByText('Replace your owned list? +1 added, −0 removed. 1 not recognised (newer than our data).')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Replace' }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': 2, '1005': 0 })
})
test('a step picture opens and closes on request', async () => {
  const { user } = setup({})
  expect(screen.queryByRole('img', { name: /Copy response/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Show me: the right-click menu' }))
  expect(screen.getByRole('img', { name: /Copy response/ })).toHaveAttribute('src', '/import/copy.webp')
  await user.click(screen.getByRole('button', { name: 'Hide picture: the right-click menu' }))
  expect(screen.queryByRole('img', { name: /Copy response/ })).toBeNull()
})
test('the same file can be chosen again after Cancel', async () => {
  const { user } = setup({ '1005': 0 })
  const input = document.querySelector<HTMLInputElement>('input[type=file]')!
  const file = new File([sample], 'avatar-info.json', { type: 'application/json' })
  await user.upload(input, file)
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))
  await user.upload(input, file)
  expect(await screen.findByRole('button', { name: 'Replace' })).toBeInTheDocument()
})
test('bad paste keeps owned', async () => {
  const { setOwned, user } = setup({ '1005': 0 })
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste('{"retcode":-100}')
  expect(screen.getByText(/retcode -100/)).toBeInTheDocument()
  expect(setOwned).not.toHaveBeenCalled()
})
test('dropped file is read', async () => {
  setup({})
  const file = new File([sample], 'avatar-info.json', { type: 'application/json' })
  fireEvent.drop(screen.getByLabelText('HoYoLAB response or scanner file'), { dataTransfer: { files: [file] } })
  await waitFor(() => expect(screen.getByText(/^Replace your owned list\? \+2 added/)).toBeInTheDocument())
})
const scan = (source: string, characters: { id: string; eidolon: number }[]) => JSON.stringify({ source, version: 4, characters })
const pasteImport = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.click(screen.getByLabelText('HoYoLAB response or scanner file'))
  await user.paste(text)
}
const partial = scan('HSR-Scanner', [{ id: '1310', eidolon: 3 }, { id: '1006', eidolon: 1 }])
const MISSING = 'This scan is missing 1 character you have ticked. +1 new.'

test('the box says scanner files work too', () => {
  setup({})
  expect(screen.getByText(/Drop its \.json file here instead\./)).toHaveTextContent(
    "Already use reliquary-archiver or Kel-Z's HSR Scanner? Drop its .json file here instead.")
})
test('partial Kel-Z scan: add and update only keeps the missing ones', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await pasteImport(user, partial)
  expect(screen.getByText(MISSING)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Add and update only' }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': 3, '1005': 0, '1006': 1 })
  expect(screen.getByText('Imported.')).toBeInTheDocument()
})
test('partial Kel-Z scan: replace removes the missing ones', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await pasteImport(user, partial)
  await user.click(screen.getByRole('button', { name: 'Replace (removes 1)' }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': 3, '1006': 1 })
})
test('partial Kel-Z scan: cancel changes nothing', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await pasteImport(user, partial)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(setOwned).not.toHaveBeenCalled()
  expect(screen.queryByText(MISSING)).toBeNull()
})
test.each([
  ['Kel-Z scan with nothing missing', partial, { '1310': 2 }, '+1 added, −0 removed.'],
  ['first import', partial, null, '+2 added, −0 removed.'],
  ['reliquary-archiver', scan('reliquary_archiver', [{ id: '1310', eidolon: 3 }]), { '1005': 0 }, '+1 added, −1 removed.'],
])('%s uses the normal confirm', async (_name, text, owned, counts) => {
  const { user } = setup(owned as OwnedMap | null)
  await pasteImport(user, text)
  expect(screen.getByText(`Replace your owned list? ${counts}`)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Replace' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add and update only' })).toBeNull()
})
test('done closes', async () => {
  const { onClose, user } = setup({})
  await user.click(screen.getByRole('button', { name: 'Done' }))
  expect(onClose).toHaveBeenCalled()
})

function Live({ initial, onChange }: { initial: OwnedMap; onChange?: (o: OwnedMap) => void }) {
  const [owned, setOwned] = useState<OwnedMap>(() => { saveOwned(initial); return initial })
  return <MyCharacters owned={owned} setOwned={o => { saveOwned(o); setOwned(o); onChange?.(o) }} onClose={() => {}} />
}

test('re-ticking a character brings its Eidolon back, even after a reload', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<Live initial={{ '1310': 2 }} />)
  await user.click(screen.getByRole('button', { name: /^Firefly · Fire ·/ }))
  unmount()
  render(<Live initial={{}} />)
  await user.click(screen.getByRole('button', { name: /^Firefly · Fire ·/ }))
  expect(screen.getByRole('button', { name: 'Change Eidolon: E2' })).toBeInTheDocument()
})

test('Eidolon can be set by hand for owned characters only', async () => {
  const user = userEvent.setup()
  render(<Live initial={{ '1310': null }} />)
  // Only Firefly is ticked, so there is one Eidolon badge.
  await user.click(screen.getByRole('button', { name: 'Set the Eidolon' }))
  await user.click(screen.getByRole('button', { name: 'E4' }))
  expect(screen.getByText('E4', { selector: '.b-e' })).toBeInTheDocument()
  // Pressing the badge again closes the popup, and once more opens it.
  await user.click(screen.getByRole('button', { name: 'Change Eidolon: E4' }))
  expect(screen.queryByRole('dialog', { name: /Firefly/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Change Eidolon: E4' }))
  await user.click(screen.getByRole('button', { name: 'E?' }))
  expect(screen.getByRole('button', { name: 'Set the Eidolon' })).toHaveTextContent('E?')
  expect(screen.getByRole('button', { name: /^Firefly · Fire ·/ })).toHaveAttribute('aria-pressed', 'true')
})

test('Clear all asks to confirm, then empties the list', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await user.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(setOwned).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Yes, clear 2' }))
  expect(setOwned).toHaveBeenCalledWith({})
})
test('Clear all can be cancelled', async () => {
  const { setOwned, user } = setup({ '1310': 2 })
  await user.click(screen.getByRole('button', { name: 'Clear all' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(setOwned).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeInTheDocument()
})
test('Clear all is disabled when nothing is owned', () => {
  setup({})
  expect(screen.getByRole('button', { name: 'Clear all' })).toBeDisabled()
})

test('upcoming characters are not listed in My characters', () => {
  const newcomer = { ...allCharacters.find(c => c.id === '1310')!, id: 'pre-new', name: 'Newcomer', preview: '9.9' }
  render(<MyCharacters owned={{}} setOwned={() => {}} onClose={() => {}} characters={[...allCharacters, newcomer]} />)
  expect(screen.queryByRole('button', { name: /^Newcomer ·/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /Coming in/ })).toBeNull()
  expect(screen.getByRole('button', { name: /^Firefly · Fire ·/ })).toBeInTheDocument()
})

test('an import without characters says so and offers no Replace', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await pasteImport(user, '{"retcode":0,"data":{"avatar_list":[]}}')
  expect(screen.getByRole('alert')).toHaveTextContent('No characters found, so nothing was changed.')
  expect(screen.queryByRole('button', { name: /^Replace/ })).toBeNull()
  expect(setOwned).not.toHaveBeenCalled()
})

test('Escape on an Eidolon badge closes its menu first, then the window', async () => {
  const { onClose, user } = setup({ '1310': 2 })
  const badge = screen.getByRole('button', { name: 'Change Eidolon: E2' })
  badge.focus()
  await user.keyboard('{Enter}{Escape}')
  expect(screen.queryByRole('dialog', { name: /Firefly/ })).toBeNull()
  expect(onClose).not.toHaveBeenCalled()
  badge.focus()
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})

const march = () => screen.getAllByRole('button', { name: /^March 7th \(/ })
const tb = () => screen.getAllByRole('button', { name: /^Trailblazer \(/ })
const pickPath = async (user: ReturnType<typeof userEvent.setup>, who: string, path: RegExp) => {
  await user.click(screen.getByRole('button', { name: `Change ${who} path` }))
  await user.click(screen.getByRole('option', { name: path }))
}
function live(initial: OwnedMap) {
  localStorage.clear()
  let now = initial
  render(<Live initial={initial} onChange={o => { now = o }} />)
  return { user: userEvent.setup(), owned: () => now }
}

test('one March 7th card, counted once; its badge shows each path\'s own Eidolon', async () => {
  const { user, owned } = live({ '1001': 6, '1224': 2 })
  expect(march()).toHaveLength(1)
  expect(screen.getByText('March 7th')).toBeInTheDocument()
  expect(screen.getByText(/^1 owned/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Change Eidolon: E6' })).toBeInTheDocument()
  await pickPath(user, 'March 7th', /^The Hunt · Imaginary$/)
  expect(screen.getByRole('button', { name: 'Change Eidolon: E2' })).toBeInTheDocument()
  expect(owned()).toEqual({ '1001': 6, '1224': 2 })
})
test('an Eidolon can be set for a path the import did not bring', async () => {
  const { user, owned } = live({ '1001': 6 })
  await pickPath(user, 'March 7th', /^The Hunt/)
  await user.click(screen.getByRole('button', { name: 'Set the Eidolon' }))
  await user.click(screen.getByRole('button', { name: 'E3' }))
  expect(owned()).toEqual({ '1001': 6, '1224': 3 })
})
test('unticking takes every path out, and ticking again brings every Eidolon back', async () => {
  const { user, owned } = live({ '1001': 6, '1224': 2, '1310': 0 })
  await user.click(march()[0])
  expect(owned()).toEqual({ '1310': 0 })
  await user.click(march()[0])
  expect(owned()).toEqual({ '1001': 6, '1224': 2, '1310': 0 })
})
test('a filter finds a character by any path and shows that path', async () => {
  const { user } = live({ '1001': 6 })
  await user.click(screen.getByRole('button', { name: 'Filter The Hunt' }))
  expect(march()).toHaveLength(1)
  expect(march()[0]).toHaveAccessibleName(/^March 7th \(The Hunt\)/)
  await user.click(screen.getByRole('button', { name: 'Filter Fire' }))
  expect(screen.queryByRole('button', { name: /^March 7th/ })).toBeNull()
})
test('Trailblazer: two cards until you tick yours, then one', async () => {
  const { user, owned } = live({})
  expect(screen.getByText(/^Trailblazer ♂/)).toBeInTheDocument()
  expect(tb().map(el => el.getAttribute('aria-label'))).toEqual([expect.stringContaining(' · male'), expect.stringContaining(' · female')])
  await user.click(tb()[1])
  expect(owned()).toEqual({ '8002': null })
  expect(tb()).toHaveLength(1)
  expect(screen.getByText('Trailblazer')).toBeInTheDocument()
  await user.click(tb()[0])
  expect(tb()).toHaveLength(2)
})
test('owning both Trailblazer genders: one card, and one click unticks both', async () => {
  const { user, owned } = live({ '8001': 0, '8004': 1 })
  expect(tb()).toHaveLength(1)
  expect(screen.getByText(/^1 owned/)).toBeInTheDocument()
  await user.click(tb()[0])
  expect(owned()).toEqual({})
})

test('Replace keeps the Eidolon and light cone of a path the file leaves out', async () => {
  const setOwned = vi.fn()
  const cones = { '1224': { id: '21004', s: 5 }, '8008': { id: '21004', s: 1 }, '1005': { id: '21004', s: 2 } }
  render(<MyCharacters owned={{ '1001': 5, '1224': 2, '1005': 0 }} setOwned={setOwned} cones={cones} onClose={() => {}} />)
  const user = userEvent.setup()
  const file = [{ id: 1001, rank: 6, equip: { id: 23025, rank: 1 } }, { id: 8002, rank: 6 }].map(a => ({ equip: {}, ...a }))
  await pasteImport(user, JSON.stringify({ retcode: 0, data: { avatar_list: file } }))
  expect(screen.getByText(/\+1 added, −1 removed/)).toBeInTheDocument() // Kafka goes, The Hunt stays.
  await user.click(screen.getByRole('button', { name: 'Replace' }))
  expect(setOwned).toHaveBeenCalledWith({ '1001': 6, '1224': 2, '8002': 6 },
    { '1001': { id: '23025', s: 1 }, '1224': { id: '21004', s: 5 }, '8008': { id: '21004', s: 1 } })
})
