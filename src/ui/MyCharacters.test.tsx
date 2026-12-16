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
  await user.click(screen.getByRole('button', { name: /^Firefly ·/ }))
  expect(setOwned).toHaveBeenCalledWith({ '1310': null })
})
test('unticking keeps the rest', async () => {
  const { setOwned, user } = setup({ '1310': 2, '1005': 0 })
  await user.click(screen.getByRole('button', { name: /^Firefly ·/ }))
  expect(setOwned).toHaveBeenCalledWith({ '1005': 0 })
})
test('search filters the grid', async () => {
  const { user } = setup({})
  await user.type(screen.getByPlaceholderText('Search characters…'), 'firef')
  expect(screen.getByRole('button', { name: /^Firefly ·/ })).toBeInTheDocument()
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
