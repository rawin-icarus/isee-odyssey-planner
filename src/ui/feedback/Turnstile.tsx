import { useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY } from '../../config'

export interface CaptchaProps {
  onToken(token: string | null): void
  /** The check couldn't load or failed (ad blocker, network, wrong hostname). */
  onError(): void
  /** Changing this asks for a fresh check (tokens work only once). */
  resetKey: number
}

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string
  remove(id: string): void
}
declare global { interface Window { turnstile?: TurnstileApi } }

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<void> | null = null

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { loading = null; s.remove(); reject(new Error('Turnstile failed to load')) }
    document.head.appendChild(s)
  })
  return loading
}

/** Cloudflare's spam check. Most visitors never see a puzzle; at most one click. */
export default function Turnstile({ onToken, onError, resetKey }: CaptchaProps) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let id: string | undefined
    let gone = false
    loadTurnstile()
      .then(() => {
        if (gone || !box.current || !window.turnstile) return
        id = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'dark',
          callback: (t: string) => onToken(t),
          'expired-callback': () => onToken(null),
          'error-callback': () => { onToken(null); onError() },
        })
      })
      .catch(() => { onToken(null); onError() })
    return () => {
      gone = true
      if (id) window.turnstile?.remove(id)
    }
  }, [onToken, onError, resetKey])
  return <div ref={box} className="fb-captcha" />
}
