# Preview characters (Ellen, Astra Yao) — design

Date: 2026-12-17 · Size: small change

## Why
HSR 4.8 (around 23/12/2026) adds Ellen (5★ Ice Destruction, limited banner) and Astra Yao (5★ Quantum Harmony, free login event 4.8–5.0). Isee's Odyssey starts in 5.0, so players want to plan 5.0 teams with them now. StarRailRes doesn't list them yet and their game IDs aren't known.

## Goals
- Before the patch, both appear for everyone (own plans and shared links) and count as owned. They can be picked, dragged into teams, and suggested by helpers. **Update 17/12:** they appear only in the roster's **Upcoming** row (not under Your characters, not in My characters, not in the friend picker). They can't be the friend pick: nobody can lend a character that isn't out (the friend rule refuses it, and a link that has one as the friend is flagged as a problem). 5.0 previews (Firefly · Afterflare, Trailblazer (Finality), Hearthlorn) and the new Finality path were added; a path's filter button shows only once a released character has that path. **Update 28/12:** they can be the friend pick (player feedback): the mode itself starts in 5.0, so friends can have them by then.
- They show a **"4.8" chip** (option A in `design/preview-badge-options.html`) so nobody mistakes them for normal owned characters.
- After the patch ships in our app, they become **normal characters for everyone** (Astra Yao too). Any plan that already has them in a team keeps them as owned.

## Non-goals
- No "mark as owned" toggle for preview characters before the patch.
- No guessed game IDs, and no icon art from unofficial sources.

## Approaches considered
1. **Preview flag plus a temporary-ID map (picked).** Temporary IDs now, swapped for the real ones at load time after the patch. Ships now.
2. Wait for the real IDs. Simpler, but nobody can plan with them until patch day. Rejected.
3. Model them as period trials. Rejected: trials change how the roster count works and are set per period.

## Design
- **Data:** two entries in `src/data/characters.manual.json` with IDs `pre-ellen` and `pre-astra` and a new optional field `preview: "4.8"` (the version label shown on the chip). `Character` gets `preview?: string`. `icon` may be empty: the portrait then shows the name's initials (E, AY) on a dark tile.
- **Available to everyone:** wherever the owned set is built (your own list, or the sharer's list from a link), every catalog character with `preview` is added. Rules, problem checks, the friend pick and drag all use that set, so nothing else needs special cases. The stored owned list and the `o` part of share links do **not** get the preview IDs written into them.
- **Badge:** `Portrait` shows a "4.8" chip (gold outline, top-left, same size as T) for preview characters. If the tile is also the friend pick, F takes the corner and the tooltip still says "Coming in 4.8". The tooltip/label adds "Coming in 4.8 (preview)". The ⓘ legend on the roster gets a "4.8 · Coming in 4.8 (preview)" line, shown only while a preview character exists.
- **My Characters:** preview characters are not listed (superseded: they first showed lit with a toast).
- **At the patch (a later, small commit):** remove the two manual entries (StarRailRes provides the real ones), and fill `src/plan/aliases.ts`: `{ 'pre-ellen': '<real id>', 'pre-astra': '<real id>' }`. On load of a saved plan or share link, every aliased ID in teams, friend, ownTrials and the owned list is swapped for the real one. Any swapped character that's in the plan's teams as your own pick (not the friend pick, which is borrowed) is added to that plan's owned list with Eidolon unknown: your own saved list for your own plan, the sharer's list in memory for a link. The alias map ships empty now, with tests that cover the swap.

## Left to the builder
- The exact place to add preview IDs to the owned set (likely `ownedSet` / `usePlanner`).
- Initials rule: first letter of the first two words of the name.
- `npm test` must keep passing. The `validate` checks must accept `pre-*` IDs in period files (they probably won't be used there).
