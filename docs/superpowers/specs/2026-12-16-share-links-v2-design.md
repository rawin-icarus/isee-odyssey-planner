# Share links v2: sharer's box + short links (approved 2026-12-16)

## Why
Community feedback (Discord): a shared link only showed the plan, judged against the *viewer's* box, so helpers
(e.g. mrpokke) couldn't suggest teams from what the sharer really owns. And the link is "overwhelmingly long".
The share link's job is: a helper sees everything the sharer has and can rebuild teams with it.

## Goals
1. Every share link carries the sharer's owned characters and eidolons (always, no checkbox).
2. Opening a link with a box uses **the sharer's box everywhere**: Roster page character pool, ✕ not-owned marks,
   rule checks (`canAddToTeam`, `findProblems`) and eidolon badges (stages + overview image).
3. Short links: "Copy share link" copies `<origin>/s/<code>`, stored server-side for 1 year.
4. Overview image: stage notes wrap to a new line instead of being cut with "…".

## Non-goals
- No accounts, no editing a short link after it's made, no view counts.
- The viewer's own box and plan are never touched until they press "Save as my plan" (already true today).

## Approaches considered
- Shortening: **server short links in D1** (picked) vs. tighter client encoding only (still hundreds of chars once the
  box is in) vs. both. Storage: **D1** (picked: 100k writes/day free) vs. KV (only 1,000 writes/day, shared with feedback).
- Viewer: **sharer's box** (picked) vs. a toggle between sharer's and own box (more UI, not needed).

## Design
### Link format (client, `src/plan/share.ts`)
- Bump compact format to `v: 2`, adding `o`: the owned box. Encoding is the builder's call, but compact
  (e.g. a string grouping ids by eidolon) since the long link is still the fallback. `v: 1` links keep decoding;
  they have no box, so the viewer's own box is used as today.
- `decode` returns the plan plus `owned: OwnedMap | null`.

### Shared view (client)
- `usePlanner`: while viewing a shared plan that has a box, `owned`/`ownedIds` (and so the reducer, problems, pool,
  eidolons) come from the sharer's box. Own box is untouched.
- Banner: "Viewing a shared plan · showing their characters. Changes here aren't saved." (v1 link: today's text.)
- "My characters" button hidden while viewing a shared plan.
- "Save as my plan" saves the plan only, not the box.

### Short links (Worker + D1)
- D1 database `isee-share`, table `links(code TEXT PRIMARY KEY, payload TEXT NOT NULL, created_at, expires_at)`.
- `POST /api/share` body `{ plan: "<encoded>" }`: validate (≤ 10 KB, decodes to a v1/v2 compact plan), code = first 8
  base62 chars of SHA-256(payload); upsert, setting `expires_at = now + 365 days` (re-copying the same plan refreshes it).
  Returns `{ code }`. Daily cap on new rows (default 20,000, env `SHARE_DAILY_CAP`) → 503 `busy`.
- `GET /s/<code>` (Worker runs first for `/s/*`): found and not expired → 302 to `/#plan=<payload>`;
  else 302 to `/#plan-missing`, and the app toasts "This short link has expired or doesn't exist."
- Cron trigger once a day deletes expired rows.
- Client: Copy share link → POST; success copies the short link; failure copies the long link and toasts
  "Couldn't make a short link, copied the full link instead."
- Copy text under the buttons: "The link holds your plan and your characters. Short links last a year."
- Feedback form keeps attaching the long link (no writes).

### Overview note
- `.ov-note` wraps (no ellipsis), in the page and the exported image.

## Left to the builder
Exact `o` encoding, code collision handling (lengthen code if an existing row has a different payload),
D1 migration file layout, UPDATING.md notes for the D1 database.
