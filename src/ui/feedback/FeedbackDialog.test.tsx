import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ComponentType } from 'react'
import type { CaptchaProps } from './Turnstile'
import FeedbackDialog from './FeedbackDialog'

let mounts = 0
function FakeCaptcha({ onToken }: CaptchaProps) {
  useEffect(() => { mounts++; onToken('tok') }, [onToken])
  return <div data-testid="captcha" />
}

function BrokenCaptcha({ onError }: CaptchaProps) {
  useEffect(() => { onError() }, [onError])
  return null
}

function setup(opts: { planUrl?: string | null; result?: string; enabled?: boolean; captcha?: ComponentType<CaptchaProps> } = {}) {
  mounts = 0
  const send = vi.fn(async () => (opts.result ?? 'ok') as never)
  const onClose = vi.fn()
  render(
    <FeedbackDialog planUrl={opts.planUrl ?? null} onClose={onClose} captcha={opts.captcha ?? FakeCaptcha} send={send}
      checkEnabled={async () => opts.enabled ?? true} />,
  )
  return { send, onClose, user: userEvent.setup() }
}

const messageBox = () => screen.findByLabelText("What happened, or what's your idea?")

describe('FeedbackDialog', () => {
  it('enables Send only once there is a message', async () => {
    const { user } = setup()
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.type(await messageBox(), 'Broken route')
    expect(send).toBeEnabled()
    expect(screen.getByText('12 / 2000')).toBeInTheDocument()
  })

  it('sends the fields once, even on a double click', async () => {
    const { user, send } = setup()
    await user.type(await messageBox(), 'Broken route')
    await user.dblClick(screen.getByRole('button', { name: 'Send' }))
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith({ type: 'bug', message: 'Broken route', discord: '', planUrl: '', token: 'tok', website: '' })
    expect(await screen.findByText('Thanks! Your feedback was sent.')).toBeInTheDocument()
  })

  it('sends the chosen type and Discord name', async () => {
    const { user, send } = setup()
    await user.click(screen.getByRole('radio', { name: 'Idea' }))
    await user.type(await messageBox(), 'Dark mode toggle')
    await user.type(screen.getByLabelText(/Discord name/), 'kai')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'idea', discord: 'kai' }))
  })

  it('attaches the plan only when ticked', async () => {
    const { user, send } = setup({ planUrl: 'https://site.dev/#plan=abc' })
    const box = screen.getByRole('checkbox', { name: /Attach my current plan/ })
    expect(box).not.toBeChecked()
    await user.click(box)
    await user.type(await messageBox(), 'Bug')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ planUrl: 'https://site.dev/#plan=abc' }))
  })

  it('hides the plan checkbox when there is no plan', async () => {
    setup()
    await messageBox()
    expect(screen.queryByRole('checkbox', { name: /Attach my current plan/ })).not.toBeInTheDocument()
  })

  it('keeps the message and resets the spam check on an error', async () => {
    const { user } = setup({ result: 'busy' })
    await user.type(await messageBox(), 'Broken route')
    expect(mounts).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Lots of feedback today, please try again tomorrow.')).toBeInTheDocument()
    expect(await messageBox()).toHaveValue('Broken route')
    await waitFor(() => expect(mounts).toBe(2))
  })

  it.each([
    ['paused', 'Feedback is paused right now. Please try again later.'],
    ['captcha', 'The spam check failed, please try again.'],
    ['network', "Couldn't send. Check your connection and try again."],
    ['invalid', 'Please check your message and try again.'],
  ])('shows a message for %s', async (result, text) => {
    const { user } = setup({ result })
    await user.type(await messageBox(), 'x')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it('shows the paused notice instead of the form when feedback is off', async () => {
    setup({ enabled: false })
    expect(await screen.findByText('Feedback is paused right now. Please try again later.')).toBeInTheDocument()
    expect(screen.queryByLabelText("What happened, or what's your idea?")).not.toBeInTheDocument()
  })

  it('explains when the spam check cannot load', async () => {
    setup({ captcha: BrokenCaptcha })
    expect(await screen.findByText(/The spam check couldn't load/)).toBeInTheDocument()
  })

  it('does not drop a half-written message on Escape or a backdrop click', async () => {
    const { user, onClose } = setup()
    await user.type(await messageBox(), 'Half a report')
    await user.keyboard('{Escape}')
    await user.pointer({ keys: '[MouseLeft]', target: document.querySelector('.overlay')! })
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Escape', async () => {
    const { user, onClose } = setup()
    await messageBox()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('has a hidden honeypot field people never reach', async () => {
    setup()
    await messageBox()
    const trap = document.querySelector('input[name="website"]') as HTMLInputElement
    expect(trap).toHaveAttribute('tabindex', '-1')
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull()
  })
})
