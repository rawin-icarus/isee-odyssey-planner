import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ToastProvider } from '../Toast'
import ConePicker from './ConePicker'

const picker = (trial: boolean) => (
  <ToastProvider>
    <ConePicker name="Firefly" path="Destruction" value={undefined} onChange={() => {}}
      eidolon={trial ? undefined : { value: 2, onChange: () => {} }} copy={{ trial, onSwitch: () => {} }} />
  </ToastProvider>
)
afterEach(() => vi.restoreAllMocks())

test('scrolling inside the popup keeps it open; scrolling the page closes it', async () => {
  render(picker(false))
  await userEvent.click(screen.getByRole('button', { name: 'Add a light cone' }))
  fireEvent.scroll(screen.getByRole('dialog'))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.scroll(document)
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('switching to your own copy adds the Eidolon row: the popup moves so it still fits', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 180, bottom: 200, left: 0 } as DOMRect)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.querySelector('.cone-e') ? 560 : 500
  })
  const { rerender } = render(picker(true))
  await userEvent.click(screen.getByRole('button', { name: 'Add a light cone' }))
  const top = () => parseFloat(screen.getByRole('dialog').style.top)
  expect(top()).toBe(206)
  rerender(picker(false))
  expect(top()).toBe(window.innerHeight - 8 - 560)
})
