# Feedback Form Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Send feedback" footer link opens an in-page form. A small Worker route checks for spam and emails each message to the owner through Resend, keeping messages over the daily cap in KV.

**Architecture:** The existing Workers static-assets deploy gains a `main` script. Only `/api/*` runs the script first; everything else stays static. The request handler is a pure function `handleFeedback(request, env, deps)` so tests can inject `fetch`, the clock and ids. Validation lives in `src/feedback/payload.ts`, shared by the browser and the Worker.

**Tech Stack:** Vite + React 19 + TS, Vitest + Testing Library (existing). Cloudflare Workers + KV + Turnstile; Resend REST API. New dev dependency: `wrangler` (local dev only). No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-feedback-form-design.md`

## Global Constraints

- Fields: `type` ∈ `bug | idea | other`; `message` required, 1–2000 characters after trim; `discord` optional, ≤ 64 characters; `planUrl` optional, sent only when the checkbox is ticked (default off), must start with the site origin + `#plan=`, ≤ 4000 characters.
- No email field, no cookies, no tracking, nothing stored except held messages (KV, 30 days).
- Settings: vars `FEEDBACK_ENABLED` (`"true"` to accept), `FEEDBACK_DAILY_CAP` (default `20`), `FEEDBACK_TO`; secrets `RESEND_API_KEY`, `TURNSTILE_SECRET`; KV binding `FEEDBACK_KV`. Local-only var `FEEDBACK_DRY_RUN="true"` logs the email instead of sending.
- Held-message flood limit: 200 per UTC day, then 429.
- Email: from `Isee Feedback <onboarding@resend.dev>`, plain text, subject `[Feedback] <Bug|Idea|Other>: <first 60 chars of the message, newlines collapsed>`.
- Style: reuse `.overlay` / `.dialog` / `.btn`, minimal + gold; English copy.
- When `TURNSTILE_SITE_KEY` is empty in production, the footer link is hidden, so the site can deploy before the signups.

## Review Focus

- A visitor double-clicks Send → exactly one request goes out (button disabled while sending). Test in Task 4.
- A Turnstile token fails or expires after an error → the widget resets and the visitor can retry without reloading. Test in Task 4.
- Resend is down or the key is wrong → the message is held in KV, not lost, and the visitor sees success. Test in Task 2.
- A message with newlines or `<script>` → the subject is one line and the body is plain text, sent as is. Test in Task 2.
- Feedback is paused → the visitor sees "Feedback is paused right now" before typing much: the dialog asks `GET /api/feedback` on open. Test in Tasks 2 and 4.

---

### Task 1: Shared payload validation

**Files:**
- Create: `src/feedback/payload.ts`
- Test: `src/feedback/payload.test.ts`

**Interfaces:**
- Produces:
  - `type FeedbackType = 'bug' | 'idea' | 'other'`
  - `interface FeedbackPayload { type: FeedbackType; message: string; discord: string; planUrl: string; token: string; website: string }` (`website` is the honeypot)
  - `const MESSAGE_MAX = 2000, DISCORD_MAX = 64, PLAN_URL_MAX = 4000`
  - `parsePayload(raw: unknown, origin: string): FeedbackPayload | null` trims strings, fills missing optional fields with `''`, returns `null` when invalid.
  - `const TYPE_LABEL: Record<FeedbackType, string>` = `{ bug: 'Bug', idea: 'Idea', other: 'Other' }`

- [ ] **Step 1: Write failing tests** `parsePayload`:
  - accepts `{type:'bug', message:' hi ', token:'t'}` → `message === 'hi'`, `discord === ''`, `planUrl === ''`, `website === ''`
  - `null` for unknown type, empty/whitespace message, message of 2001 chars, discord of 65 chars, non-object input, missing token
  - `planUrl` `'https://evil.example/#plan=x'` with origin `'https://site.dev'` → `null`; `'https://site.dev/#plan=abc'` → kept
  - a filled `website` is still parsed (the handler decides what to do with it)
- [ ] **Step 2: Run** `npx vitest run src/feedback/payload.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/feedback/payload.ts` per Interfaces.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(feedback): shared payload validation`

### Task 2: Worker feedback handler

**Files:**
- Create: `worker/feedback.ts`, `worker/env.ts`
- Test: `worker/feedback.test.ts` (first line `// @vitest-environment node`)

**Interfaces:**
- Consumes: `parsePayload`, `TYPE_LABEL` from `../src/feedback/payload`
- Produces:
  - `worker/env.ts`: minimal local types (no `@cloudflare/workers-types`): `interface KV { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> }`, `interface Env { FEEDBACK_KV: KV; FEEDBACK_ENABLED?: string; FEEDBACK_DAILY_CAP?: string; FEEDBACK_TO?: string; FEEDBACK_DRY_RUN?: string; RESEND_API_KEY?: string; TURNSTILE_SECRET?: string; ASSETS: { fetch(r: Request): Promise<Response> } }`
  - `interface Deps { fetch: typeof fetch; now: () => Date; id: () => string; log: (s: string) => void }`
  - `handleFeedback(request: Request, env: Env, deps: Deps): Promise<Response>`, which returns JSON
  - `feedbackStatus(env: Env): Response` → `{ enabled: boolean }` for `GET`

Responses (JSON): `200 {ok:true}`; `400 {ok:false,error:'invalid'}`; `403 'captcha'`; `413 'invalid'` when the body is over 10 KB; `429 'busy'`; `503 'paused'`.

Order inside `handleFeedback`: size → JSON parse + `parsePayload(raw, new URL(request.url).origin)` → honeypot (`website !== ''` → 200, nothing else happens) → paused (`FEEDBACK_ENABLED !== 'true'` or cap `0`) → Turnstile (`POST https://challenges.cloudflare.com/turnstile/v0/siteverify`, form body `secret`, `response`, `remoteip` from `CF-Connecting-IP`; `success !== true` → 403) → counter `count:<YYYY-MM-DD UTC>`, `expirationTtl` 172800 → if count < cap: increment, send email (`POST https://api.resend.com/emails`, `Authorization: Bearer`, JSON `{from,to:[FEEDBACK_TO],subject,text}`), and hold instead when the send fails (non-2xx or throws) → else hold. Hold = check `heldcount:<date>` < 200 (else 429), then put `held:<date>:<id>` = JSON `{...fields, at: ISO}` with `expirationTtl` 2592000, and increment `heldcount:<date>` (TTL 172800). Dry run: `log` the email text and treat it as sent.

Email body lines: `Type: Bug`, `Discord: <value or —>`, `Plan: <url or —>`, blank line, message. The `token` and `website` fields are never included.

- [ ] **Step 1: Write failing tests** using an in-memory KV (a `Map` that records TTLs) and a fake `fetch` routed by URL:
  - honeypot filled → 200, no fetch calls, no KV writes
  - bad JSON / long message → 400; body of 10,241 bytes → 413
  - `FEEDBACK_ENABLED` unset → 503 `paused`; cap `'0'` → 503
  - siteverify `{success:false}` → 403, and Resend is never called
  - under the cap → one Resend call with the exact subject for message `"Line one\nline two <script>"` → `[Feedback] Bug: Line one line two <script>`; the body contains `Discord: —`; `count:2026-12-16` becomes `'1'` with TTL 172800
  - at the cap (`count` = `'20'`) → no Resend call; `held:2026-12-16:<id>` stored with TTL 2592000; response 200
  - Resend returns 500 → held, response 200
  - `heldcount` = `'200'` and over the cap → 429 `busy`
  - dry run → `log` called with the email text and no Resend call
  - `feedbackStatus` → `{enabled:false}` when unset, `{enabled:true}` when `'true'` and cap > 0
- [ ] **Step 2: Run** `npx vitest run worker/feedback.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `worker/env.ts` and `worker/feedback.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(feedback): worker handler with turnstile, cap and hold`

### Task 3: Worker entry, deploy config and local dev

**Files:**
- Create: `worker/index.ts`, `worker/index.test.ts`, `tsconfig.worker.json`, `.dev.vars.example`
- Modify: `wrangler.jsonc`, `tsconfig.json` (add a reference), `vite.config.ts` (proxy), `package.json` (`wrangler` devDep, script `"dev:api": "wrangler dev --port 8787"`), `.gitignore` (`.dev.vars`, `.wrangler/`)

**Interfaces:**
- Consumes: `handleFeedback`, `feedbackStatus`, `Env`
- Produces: `export default { fetch(request: Request, env: Env): Promise<Response> }`. `/api/feedback`: `POST` → handler with real deps (`fetch`, `() => new Date()`, `crypto.randomUUID`, `console.log`); `GET` → `feedbackStatus`; other methods → 405; other `/api/*` → 404; everything else → `env.ASSETS.fetch(request)`.

`wrangler.jsonc` additions: `"main": "worker/index.ts"`; under `assets`: `"binding": "ASSETS"` and `"run_worker_first": ["/api/*"]`; `"kv_namespaces": [{ "binding": "FEEDBACK_KV", "id": "REPLACE_WITH_KV_ID" }]` (the owner fills in the id after creating it); `"vars": { "FEEDBACK_DAILY_CAP": "20" }`. Leave `FEEDBACK_ENABLED` out of `vars` so dashboard edits aren't overwritten on deploy, and add `"keep_vars": true`.

`.dev.vars.example`: `FEEDBACK_ENABLED=true`, `FEEDBACK_DRY_RUN=true`, `FEEDBACK_TO=you@example.com`, `TURNSTILE_SECRET=1x0000000000000000000000000000000AA` (Cloudflare's always-pass test secret).

Vite: `server.proxy['/api'] = 'http://localhost:8787'`.

`tsconfig.worker.json`: same compiler flags as app minus DOM-only types, `"lib": ["ES2023", "DOM"]` (Request/Response types), `"types": ["vitest/globals"]`, include `worker` and `src/feedback/payload.ts`.

- [ ] **Step 1: Write failing tests** for `worker/index.ts`: GET `/api/feedback` → JSON `enabled`; PUT → 405; `/api/nope` → 404; `/` → `ASSETS.fetch` called with the request.
- [ ] **Step 2: Run** `npx vitest run worker/index.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `worker/index.ts` and the config changes; run `npm i -D wrangler`.
- [ ] **Step 4: Run** `npm run build`. Expected: all tests pass, `tsc -b` clean, Vite build OK. Then `npx wrangler deploy --dry-run --outdir .wrangler/dry` is expected to bundle with no errors.
- [ ] **Step 5: Commit** `feat(feedback): worker entry, wrangler config, local api dev`

### Task 4: Feedback dialog, Turnstile widget and footer link

**Files:**
- Create: `src/feedback/send.ts`, `src/ui/feedback/Turnstile.tsx`, `src/ui/feedback/FeedbackDialog.tsx`, `src/ui/feedback/FeedbackDialog.test.tsx`
- Modify: `src/config.ts`, `src/ui/Footer.tsx`, `src/ui/App.tsx`, `src/styles/app.css`, `src/ui/App.test.tsx` (footer link opens the dialog)

**Interfaces:**
- Consumes: `FeedbackType`, `MESSAGE_MAX`, `DISCORD_MAX`, `TYPE_LABEL`; `shareUrl(plan, base)` from `src/plan/share.ts`
- Produces:
  - `config.ts`: `export const TURNSTILE_SITE_KEY = import.meta.env.DEV ? '1x00000000000000000000AA' : ''` (owner pastes the real key after signup)
  - `send.ts`: `type SendResult = 'ok' | 'invalid' | 'captcha' | 'busy' | 'paused' | 'network'`; `sendFeedback(body: Omit<FeedbackPayload,'website'> & { website: string }, f = fetch): Promise<SendResult>`; `feedbackEnabled(f = fetch): Promise<boolean>` (true on network error, so the form still shows)
  - `Turnstile.tsx`: `interface CaptchaProps { onToken(t: string | null): void; resetKey: number }`; `default function Turnstile(props: CaptchaProps)`, which loads `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` once, renders with `theme: 'dark'`, and calls `onToken(null)` on expire/error
  - `FeedbackDialog.tsx`: `props { planUrl: string | null; onClose(): void; captcha?: ComponentType<CaptchaProps>; send?: typeof sendFeedback; checkEnabled?: typeof feedbackEnabled }`
  - Footer: `props { onFeedback?: () => void }`; renders a `<button className="linklike">Send feedback</button>` when `onFeedback` is given and `TURNSTILE_SITE_KEY` is not empty
  - App: `const [feedback, setFeedback] = useState(false)`; passes `planUrl = planner.plan.roster.length ? shareUrl(planner.plan, location.origin + location.pathname) : null`

Dialog behavior and copy:
- Title "Send feedback". Type as three segmented buttons (Bug selected by default). Textarea label "What happened, or what's your idea?" with a live `n / 2000` counter. Input "Discord name (optional, if you'd like a reply)". Checkbox "Attach my current plan (helps with bugs)", unticked, shown only when `planUrl` is set. A hidden honeypot input `name="website"` (`tabIndex={-1}`, `autoComplete="off"`, visually hidden with `aria-hidden`). Note: "No account needed. We only get what you type here."
- Send is disabled until the message isn't blank and a token exists; it's also disabled while sending, with the label "Sending…".
- Results: `ok` → the form is replaced by "Thanks! Your feedback was sent." plus a Close button; `paused` → "Feedback is paused right now. Please try again later."; `busy` → "Lots of feedback today, please try again tomorrow."; `captcha` → "The spam check failed, please try again."; `network` → "Couldn't send. Check your connection and try again."; `invalid` → "Please check your message and try again." Any error bumps `resetKey` and clears the token. Typed text is kept on every error.
- On open, `checkEnabled()`; if false, show the paused text instead of the form.
- Escape and backdrop click close the dialog (same pattern as `MyCharacters`). Focus moves to the textarea on open.

- [ ] **Step 1: Write failing tests** (`FakeCaptcha` calls `onToken('tok')` in an effect; `send` is a `vi.fn`):
  - footer "Send feedback" opens the dialog (App.test, with `TURNSTILE_SITE_KEY` non-empty in test via DEV)
  - Send is disabled when the message is blank; typing "Broken route" enables it
  - submit calls `send` once with `{type:'bug', message:'Broken route', discord:'', planUrl:'', token:'tok', website:''}`; a double click still makes a single call
  - ticking "Attach my current plan" sends `planUrl`; the checkbox isn't rendered when `planUrl` is null
  - `send` resolving `'busy'` shows the busy text, keeps the message, and the captcha remounts (resetKey changes; the fake records its mounts)
  - `'ok'` shows the thanks text
  - `checkEnabled` resolving false shows the paused text and no textarea
  - `send.ts`: maps 200 → `'ok'`, 403 → `'captcha'`, 429 → `'busy'`, 503 → `'paused'`, 400/413 → `'invalid'`, a rejected fetch → `'network'`
- [ ] **Step 2: Run** `npx vitest run src/ui/feedback src/feedback src/ui/App.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the files above. CSS: `.linklike` (a button styled like `.foot a`), `.seg` segmented buttons with a gold active state, `.fb-form` stacked fields, `.sr-only` for the honeypot. Dialog width `min(520px, 100%)`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass (179 existing + new).
- [ ] **Step 5: Commit** `feat(feedback): in-page feedback dialog with turnstile`

### Task 5: Owner setup docs and end-to-end check

**Files:**
- Modify: `UPDATING.md` (new section "5. Feedback form": plain-language signup steps, settings table, how to pause, how to read held messages), `CLAUDE.md` (status line)

- [ ] **Step 1: Write the docs.**
  - Turnstile: Dashboard → Turnstile → Add widget, mode Managed, hostnames `isee-odyssey-planner.ihsr.workers.dev` and `localhost` → paste the site key into `src/config.ts` → the secret goes to Worker → Settings → Variables and Secrets as `TURNSTILE_SECRET`.
  - Resend: sign up with the receiving inbox → API Keys → create (Sending access) → secret `RESEND_API_KEY`; var `FEEDBACK_TO` = the same inbox.
  - KV: Storage & Databases → KV → Create `isee-feedback` → copy the id into `wrangler.jsonc`.
  - `FEEDBACK_ENABLED=true` as a text variable.
  - Pause: set `FEEDBACK_ENABLED` to `false` (instant, no redeploy). Daily cap: `FEEDBACK_DAILY_CAP`. Held messages: KV → `isee-feedback` → keys starting `held:`, or ask Claude through the Cloudflare connector.
  - Gmail tip: a filter on subject `[Feedback]` → label.
- [ ] **Step 2: Local end-to-end.** `cp .dev.vars.example .dev.vars`, `npm run build`, run `wrangler dev` (port 8787) and `npm run dev`. In the browser pane: open the dialog, send a test message, see the thanks text, and confirm the wrangler log shows the dry-run email. Set the cap to `1` and send twice: the second message is held (check with `wrangler kv key list --binding FEEDBACK_KV --local`).
- [ ] **Step 3: Run** `npm run build` and `npm run lint`. Expected: clean.
- [ ] **Step 4: Commit** `docs: feedback form setup steps`. Do not push until the owner has created the KV namespace (the deploy needs a real id) and approves the push.
