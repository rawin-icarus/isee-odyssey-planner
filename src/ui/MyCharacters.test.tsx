import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import sampleJson from '../import/__fixtures__/avatar-info.sample.json'
import type { OwnedMap } from '../plan/storage'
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

function Live({ initial }: { initial: OwnedMap }) {
  const [owned, setOwned] = useState<OwnedMap>(initial)
  return <MyCharacters owned={owned} setOwned={setOwned} onClose={() => {}} />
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

test('Clear all asks to confirm, then empties the list and remembers Eidolons', async () => {
  localStorage.clear()
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await user.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(setOwned).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Yes, clear 2' }))
  expect(setOwned).toHaveBeenCalledWith({})
  expect(JSON.parse(localStorage.getItem('iop.eidolons.v1')!)).toMatchObject({ '1310': 2, '1005': 0 })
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
  setup({})
  expect(screen.queryByRole('button', { name: /^Ellen ·/ })).toBeNull()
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
