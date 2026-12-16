# Share links v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Share links carry the sharer's box (owned + eidolons), the shared view uses it everywhere, "Copy share link" copies a 1-year `/s/<code>` short link stored in D1, and overview notes wrap.

**Architecture:** `src/plan/share.ts` gains format `v: 2` with an `o` box field. `usePlanner` swaps in the sharer's box while viewing. The Worker gets `/api/share` (create) and `/s/<code>` (302 to `/#plan=…`) behind a small `LinkStore` interface with a D1 implementation, plus a daily cron purge.

**Tech Stack:** Vite + React + TS, Vitest, lz-string, Cloudflare Workers + D1 (wrangler).

**Spec:** `docs/superpowers/specs/2026-12-16-share-links-v2-design.md`

## Global Constraints
- Short link life: 365 days from the last copy (upsert refreshes `expires_at`).
- Code: first 8 base62 chars of SHA-256(payload); on a clash with a different payload, use 12 chars.
- POST body ≤ 6 KB; payload must decode (lz) to a compact plan with `v` 1 or 2 and a string `p`.
- Daily cap on new rows: env `SHARE_DAILY_CAP`, default 20000 → 503 `{ ok:false, error:'busy' }`.
- Copy text: toast on fallback "Couldn't make a short link, copied the full link instead."; line under buttons "The link holds your plan and your characters. Short links last a year."
- Missing/expired short link → 302 `/#plan-missing` → toast "This short link has expired or doesn't exist."
- Banner (link has a box): "Viewing a shared plan" + "Showing their characters. Changes here aren't saved."
- Feedback form keeps attaching the long link.
- English copy, no em dashes in new UI copy.

## Review Focus
- v1 links (no `o`) still open and use the viewer's own box. (Task 1 + Task 2 tests)
- Viewer with no box at all (`owned === null`) opens a v2 link: My characters dialog must not pop up over it. (Task 2)
- Box containing ids not in the catalog (newer/removed data) must not break decoding. (Task 1)
- Short-link POST with junk / oversized / non-plan bodies → 400, no row written. (Task 3)
- Clipboard: the short link is fetched after the click; on Safari the write must keep the click's permission (pass a Promise to `ClipboardItem` when available). (Task 4)

---

### Task 1: Share format v2 with the box

**Files:** Modify `src/plan/share.ts`, `src/plan/share.test.ts`

**Interfaces:**
- Produces: `encodePlan(plan: Plan, owned: OwnedMap | null): string`; `shareUrl(plan, owned, base)`; `currentPlanLink(plan, owned)`; `decodeShare(encoded, periods): { plan: Plan; owned: OwnedMap | null } | null` (`decodePlan` kept as `decodeShare(...)?.plan ?? null`); `ShareRead` ok case becomes `{ status: 'ok'; plan: Plan; owned: OwnedMap | null }`, plus new `{ status: 'missing' }` for hash exactly `#plan-missing`.
- Box encoding: `o: Record<'0'|'1'|…|'6'|'u', string>` — ids joined with `.`, key = eidolon, `u` = unknown (null); empty groups omitted. `owned === null` → no `o` key. Decoding drops eidolons outside 0–6 / non-string groups; unknown ids are kept (harmless).

- [ ] Step 1: Tests: `box round trip` (`{a:0,b:6,c:null}` → same map); `v1 link has no box` (decodeShare(...).owned === null); `a link without a box encodes v2 without o`; `bad o ignored` (o: 5 → owned {}); `readShareHash('#plan-missing')` → `{status:'missing'}`; update `wrong version` to use `v: 3`; update `owned set never included` → keys `['v','p','d','r','f','s','rt','n','o']`; `full plan link stays short` with a 100-id box < 2500.
- [ ] Step 2: Run `npx vitest run src/plan/share.test.ts` → FAIL.
- [ ] Step 3: Implement; `unpack` accepts v 1 or 2; update every caller (`App.tsx` feedback link, `OverviewTab`) to pass the box (`planner.owned`; Task 2 swaps it to the effective one).
- [ ] Step 4: `npx vitest run` → all pass; `npx tsc -b` clean.
- [ ] Step 5: Commit `feat: share links carry the sharer's box`.

### Task 2: Shared view uses the sharer's box

**Files:** Modify `src/ui/usePlanner.ts`, `src/ui/App.tsx`, `src/ui/SharedBanner.tsx`, `src/ui/Header.tsx` (hide My characters button); Test `src/ui/OverviewTab.test.tsx` / `src/ui/App.test.tsx`

**Interfaces:**
- Consumes: Task 1 `readShareHash` ok `{plan, owned}`.
- Produces: `usePlanner()` returns `owned` / `ownedIds` = sharer's box while viewing a shared link that has one, else own; new `myOwned: OwnedMap | null` (always your own, for MyCharacters); `sharedHasBox: boolean`. Reducer and `findProblems` use the effective set. `SharedBanner` new prop `theirBox: boolean`.

- [ ] Step 1: Tests: opening a v2 link with box `{c01:2}` while own box is `{}` → Roster pool lists c01 and no ✕ on it, eidolon badge E2 in overview; My characters button absent while viewing, back after "Back to my plan"; "Save as my plan" leaves `localStorage['iop.owned.v1']` unchanged; viewer with no own box opening a v2 link → My characters dialog not shown; `#plan-missing` → toast text from Global Constraints and hash cleared; v1 link → banner keeps today's text.
- [ ] Step 2: Run them → FAIL.
- [ ] Step 3: Implement (shared state holds `{plan, owned}`; `myChars` initial = `owned === null && viewing === 'own'`).
- [ ] Step 4: `npx vitest run` → pass.
- [ ] Step 5: Commit `feat: shared view shows the sharer's characters`.

### Task 3: Worker short links + D1

**Files:** Create `worker/share.ts`, `worker/share.test.ts`, `migrations/0001_links.sql`; Modify `worker/env.ts`, `worker/index.ts`, `worker/index.test.ts`, `wrangler.jsonc`

**Interfaces:**
- `interface LinkStore { get(code): Promise<{ payload: string; expiresAt: number } | null>; put(code, payload, expiresAt): Promise<void> /* upsert */; createdSince(ms: number): Promise<number>; purge(now: number): Promise<void> }`; `d1Store(db: D1): LinkStore` (thin SQL, not unit-tested; `D1` minimal type in env.ts: `prepare(sql).bind(...args)` with `.first<T>()`, `.run()`).
- `handleCreate(request, store, now: () => number, cap: number): Promise<Response>` → 200 `{ ok:true, code }` | 400 `invalid` | 503 `busy`.
- `handleRedirect(code, store, now, origin): Promise<Response>` → 302.
- `shortCode(payload: string, length = 8): Promise<string>` (SHA-256 via `crypto.subtle`, base62).
- Table: `links(code TEXT PRIMARY KEY, payload TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)` + index on `created_at`; `Env.SHARE_DB: D1`, `SHARE_DAILY_CAP?: string`.
- index.ts: `POST /api/share`, `/s/<code>` (code `[0-9A-Za-z]{8,12}`), `scheduled()` calls `purge`. wrangler: `run_worker_first: ["/api/*", "/s/*"]`, `d1_databases` binding `SHARE_DB` (`isee-share`, migrations_dir `migrations`), `triggers.crons: ["17 3 * * *"]`.

- [ ] Step 1: Tests with an in-memory `LinkStore`: same payload → same code, and re-post refreshes expiresAt to now+365d; junk / >6 KB / v:9 → 400 and nothing stored; cap reached → 503; redirect live → 302 `/#plan=<payload>`; expired or unknown → 302 `/#plan-missing`; `shortCode` is 8 base62 chars and stable; clash with different payload → 12-char code; index routes `/s/abc12345` to redirect and GET `/api/share` → 405.
- [ ] Step 2: `npx vitest run worker` → FAIL.
- [ ] Step 3: Implement (validation reuses `unpack` exported from `src/plan/share.ts`).
- [ ] Step 4: `npx vitest run` → pass; `npx tsc -b` clean.
- [ ] Step 5: Commit `feat: short share links stored in D1`.

### Task 4: Copy share link copies the short link

**Files:** Create `src/plan/shortLink.ts`, `src/plan/shortLink.test.ts`; Modify `src/ui/OverviewTab.tsx`, `src/ui/OverviewTab.test.tsx`

**Interfaces:** `createShortLink(encoded: string, origin: string, fetchFn = fetch): Promise<string | null>` → `${origin}/s/${code}` or null on any failure.

- [ ] Step 1: Tests: POSTs `{plan}` to `/api/share` and returns the short URL; non-200 / network error → null; OverviewTab copy writes the short URL; on null writes the long link and shows the fallback toast; helper line text from Global Constraints.
- [ ] Step 2: Run → FAIL. Step 3: Implement (prefer `navigator.clipboard.write([new ClipboardItem({'text/plain': promiseOfBlob})])` when available, else `writeText` after await). Step 4: pass. Step 5: Commit `feat: copy share link gives a short link`.

### Task 5: Overview notes wrap

**Files:** Modify `src/styles/app.css` (`.ov-note`: `white-space: normal; overflow-wrap: anywhere;` drop ellipsis; row `align-items` keeps faces centred)

- [ ] Step 1: Change CSS. Step 2: check in the browser preview that a 60-char note wraps in the page and in Save PNG. Step 3: Commit `fix: overview notes wrap instead of cutting off`.

### Task 6: Provision, docs, ship

- [ ] Step 1: `npx wrangler d1 create isee-share` → put `database_id` in wrangler.jsonc; `npx wrangler d1 migrations apply isee-share --remote` (needs the user's Cloudflare login; ask if not logged in).
- [ ] Step 2: UPDATING.md: short links section (where they live, cap var, how to look up / delete a code). CLAUDE.md status line.
- [ ] Step 3: `npm run build` passes; local check with `npm run dev:api` + `npm run dev`: copy link → open `/s/<code>` → plan with their box.
- [ ] Step 4: Commit and push to `main` (auto-deploys); verify a real short link on the live site.
