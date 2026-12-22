import { useCallback, useEffect, useRef, useState, type ComponentType, type FormEvent } from 'react'
import { DISCORD_MAX, MESSAGE_MAX, TYPE_LABEL, type FeedbackType } from '../../feedback/payload'
import { feedbackEnabled, sendFeedback, type SendResult } from '../../feedback/send'
import { useModal } from '../useModal'
import Turnstile, { type CaptchaProps } from './Turnstile'

interface Props {
  /** Share link of the current plan, or null when there's nothing to attach. */
  planUrl: string | null
  onClose(): void
  captcha?: ComponentType<CaptchaProps>
  send?: typeof sendFeedback
  checkEnabled?: typeof feedbackEnabled
}

const CAPTCHA_BROKEN = "The spam check couldn't load. Turn off blockers for this site, or try again later."
const PAUSED = 'Feedback is paused right now. Please try again later.'
const ERROR_TEXT: Record<Exclude<SendResult, 'ok'>, string> = {
  paused: PAUSED,
  busy: 'Lots of feedback today, please try again tomorrow.',
  captcha: 'The spam check failed, please try again.',
  network: "Couldn't send. Check your connection and try again.",
  invalid: 'Please check your message and try again.',
}
const TYPES = Object.keys(TYPE_LABEL) as FeedbackType[]

export default function FeedbackDialog({ planUrl, onClose, captcha: Captcha = Turnstile, send = sendFeedback, checkEnabled = feedbackEnabled }: Props) {
  const overlay = useModal()
  const [type, setType] = useState<FeedbackType>('bug')
  const [message, setMessage] = useState('')
  const [discord, setDiscord] = useState('')
  const [attach, setAttach] = useState(false)
  const [website, setWebsite] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [captchaBroken, setCaptchaBroken] = useState(false)
  const busy = useRef(false)
  const onCaptchaError = useCallback(() => setCaptchaBroken(true), [])
  // Escape and backdrop clicks close only when nothing would be lost.
  const softClose = useCallback(() => { if (message.trim() === '' || sent) onClose() }, [message, sent, onClose])

  useEffect(() => {
    let live = true
    checkEnabled().then(on => { if (live) setEnabled(on) })
    return () => { live = false }
  }, [checkEnabled])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') softClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [softClose])

  const canSend = message.trim() !== '' && token !== null && !sending

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSend || busy.current) return
    busy.current = true
    setSending(true)
    setError(null)
    const result = await send({ type, message, discord, planUrl: attach && planUrl ? planUrl : '', token, website })
    busy.current = false
    setSending(false)
    if (result === 'ok') { setSent(true); return }
    setError(ERROR_TEXT[result])
    setToken(null)
    setCaptchaBroken(false)
    setResetKey(k => k + 1)
  }

  return (
    <div ref={overlay} className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) softClose() }}>
      <div tabIndex={-1} className="dialog card fb-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-title">
        <div className="dialog-head">
          <h2 id="fb-title">Send feedback</h2>
          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          </div>
        </div>
        {sent ? (
          <p className="fb-done" role="status">Thanks! Your feedback was sent.</p>
        ) : enabled === false ? (
          <p className="fb-note" role="status">{PAUSED}</p>
        ) : (
          <form className="fb-form" onSubmit={submit}>
            <div className="seg" role="radiogroup" aria-label="Type">
              {TYPES.map(t => (
                <label key={t} className={type === t ? 'on' : ''}>
                  <input type="radio" name="fb-type" value={t} checked={type === t} onChange={() => setType(t)} />
                  {TYPE_LABEL[t]}
                </label>
              ))}
            </div>
            <div className="fb-field">
              <label htmlFor="fb-message">What happened, or what's your idea?</label>
              <textarea id="fb-message" autoFocus rows={6} maxLength={MESSAGE_MAX} value={message} onChange={e => setMessage(e.target.value)} />
              <span className="fb-count">{message.length} / {MESSAGE_MAX}</span>
            </div>
            <div className="fb-field">
              <label htmlFor="fb-discord">Discord name (optional, if you'd like a reply)</label>
              <input id="fb-discord" type="text" maxLength={DISCORD_MAX} autoComplete="off" value={discord} onChange={e => setDiscord(e.target.value)} />
            </div>
            {planUrl && (
              <label className="fb-check">
                <input type="checkbox" checked={attach} onChange={e => setAttach(e.target.checked)} />
                Attach my current plan (helps with bugs)
              </label>
            )}
            <div className="sr-only" aria-hidden="true">
              <label>Website <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
            </div>
            <Captcha key={resetKey} onToken={setToken} onError={onCaptchaError} resetKey={resetKey} />
            {captchaBroken && <p className="fb-error" role="alert">{CAPTCHA_BROKEN}</p>}
            {error && <p className="fb-error" role="alert">{error}</p>}
            <div className="fb-actions">
              <span className="fb-note">No account needed. We only get what you type here.</span>
              <button type="submit" className="btn primary" disabled={!canSend}>{sending ? 'Sending…' : 'Send'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
