# Feedback form: design (short)

Date: 2026-12-16. Status: waiting for approval.

## Why
Players should be able to send bug reports and ideas without leaving the site or making an account. Visitor experience matters more than the owner's convenience. The owner's worries are spam floods, getting too many emails, and personal data.

## Goals
- A small "Send feedback" link in the footer opens a form in a dialog. It reuses the existing dialog style (minimal + gold).
- Fields:
  - type: Bug / Idea / Other
  - message (required, max 2,000 characters)
  - Discord name (optional)
  - "Attach my current plan" checkbox, off by default. It attaches the existing share link, which never includes the owned-character list.
- Each message reaches the owner's email inbox.
- Spam protection: a honeypot field plus Cloudflare Turnstile, which is usually invisible to visitors.
- A daily email cap and an off switch, both changed in the Cloudflare dashboard with no code change.

## Non-goals and anti-goals
- No accounts, no cookies, no tracking, and no personal data beyond what people type. No email field: replies go through the optional Discord name.
- Never send visitors to an outside form page. No image puzzles.
- No admin page. Messages are stored only on days over the cap (kept 30 days).

## Approaches considered
- **A. A Worker route on the same site that sends through Resend (picked).** Turnstile, a hard daily cap and an off switch, with the cap and switch fully under the owner's control. Two signups. Most code.
- B. Web3Forms called from the browser. Least code, but the free plan only has hCaptcha (it can show puzzles), no daily cap and no history. Turnstile is Pro only there.
- C. Formspree. 50 messages a month free is too few.

Without its own domain, Cloudflare can't send the email itself. Resend's free plan (3,000 a month, 100 a day) can send from `onboarding@resend.dev` to the account owner's own address, and that is all this needs.

## How it works
1. Browser: the form sends a JSON POST to `/api/feedback` with the fields, the Turnstile token and the honeypot value.
2. Worker (`worker/index.ts`; `wrangler.jsonc` gets `main` plus `run_worker_first` for `/api/*`; static assets are served as today):
   - honeypot filled → pretend success, send nothing
   - check fields and lengths → 400
   - `FEEDBACK_ENABLED` is not `"true"` → 503 "Feedback is paused"
   - Turnstile check with Cloudflare (siteverify) fails → 403
   - daily count (KV, resets each UTC day) ≥ `FEEDBACK_DAILY_CAP` → **keep it without email**: save the message in KV (`held:<date>:<id>`, kept 30 days and then deleted automatically). The visitor sees the normal "Thanks, sent". The owner (or Claude, through the Cloudflare connector) reads held messages later. Safety limit: past 200 held messages a day (a bot flood), refuse politely with 429 so the free KV write quota isn't used up.
   - otherwise email through the Resend API to `FEEDBACK_TO`. Subject: `[Feedback] Bug: first words…`. Body: the fields, plus the plan link if attached.
3. The dialog shows a clear message for each outcome: sent, paused, try again tomorrow, check failed, network error.

Settings (Cloudflare dashboard → Worker → Settings → Variables): `FEEDBACK_ENABLED`, `FEEDBACK_DAILY_CAP` (default 20), `FEEDBACK_TO`. Secrets: `RESEND_API_KEY`, `TURNSTILE_SECRET`. The Turnstile site key (public) goes in `src/config.ts`.

Off switch: set `FEEDBACK_ENABLED` to `false`, or set the cap to `0`. The footer link stays visible, and the form explains that feedback is paused.

## Signups the owner does (steps written out in UPDATING.md)
1. **Turnstile widget** (Cloudflare dashboard → Turnstile → Add widget). Hostnames: the workers.dev address and `localhost`. Gives a site key (public) and a secret key.
2. **Resend account** with the inbox that should receive feedback → create an API key. No domain needed.
3. **KV namespace** `FEEDBACK_KV` for the daily counter (one click in the dashboard, or I give the command).
4. Paste the secrets and variables into the Worker's settings.

## Left to the builder
- Tests: the Worker logic as pure functions with mocked `fetch` (Vitest); the dialog with Testing Library; Turnstile mocked in tests and Cloudflare's test keys for local dev.
- How local dev serves `/api` (for example a Vite proxy to `wrangler dev`, or the Cloudflare Vite plugin).
- Small per-IP rate limit if it is cheap on the free plan (the Workers rate-limit binding).
