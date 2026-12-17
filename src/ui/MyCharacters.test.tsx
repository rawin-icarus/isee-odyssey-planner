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
  await user.click(screen.getByLabelText('HoYoLAB response'))
  await user.paste(sample)
  expect(screen.getByText('Replace your owned list? +1 added, −0 removed. 1 not recognised (newer than our data).')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Replace' }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': 2, '1005': 0 })
})
test('bad paste keeps owned', async () => {
  const { setOwned, user } = setup({ '1005': 0 })
  await user.click(screen.getByLabelText('HoYoLAB response'))
  await user.paste('{"retcode":-100}')
  expect(screen.getByText(/retcode -100/)).toBeInTheDocument()
  expect(setOwned).not.toHaveBeenCalled()
})
test('dropped file is read', async () => {
  setup({})
  const file = new File([sample], 'avatar-info.json', { type: 'application/json' })
  fireEvent.drop(screen.getByLabelText('HoYoLAB response'), { dataTransfer: { files: [file] } })
  await waitFor(() => expect(screen.getByText(/^Replace your owned list\? \+2 added/)).toBeInTheDocument())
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
  expect(screen.getByLabelText('Eidolon for Firefly')).toHaveValue('2')
})

test('Eidolon can be set by hand for owned characters only', async () => {
  const user = userEvent.setup()
  render(<Live initial={{ '1310': null }} />)
  expect(screen.queryByLabelText('Eidolon for Kafka')).toBeNull()
  await user.selectOptions(screen.getByLabelText('Eidolon for Firefly'), '4')
  expect(screen.getByText('E4', { selector: '.b-e' })).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Eidolon for Firefly'), '')
  expect(screen.queryByText('E4', { selector: '.b-e' })).toBeNull()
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

test('preview characters show as owned, cannot be unticked, and say why', async () => {
  const { ToastProvider } = await import('./Toast')
  const setOwned = vi.fn()
  render(<ToastProvider><MyCharacters owned={{ '1310': 0 }} setOwned={setOwned} onClose={vi.fn()} /></ToastProvider>)
  const ellen = screen.getByRole('button', { name: /^Ellen ·.*Coming in 4\.8/ })
  expect(ellen).toHaveClass('owned')
  expect(screen.queryByRole('combobox', { name: 'Eidolon for Ellen' })).toBeNull()
  expect(screen.getByText(/^1 owned/)).toBeInTheDocument()
  await userEvent.setup().click(ellen)
  expect(setOwned).not.toHaveBeenCalled()
  expect(await screen.findByText('Everyone can plan with Ellen until 4.8 is out', { selector: '.toast' })).toBeInTheDocument()
})
