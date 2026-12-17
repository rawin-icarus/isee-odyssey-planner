# Isee's Odyssey Planner

Free community website for planning Honkai: Star Rail's **Isee's Odyssey** mode (replaces Pure Fiction in v5.0, around Feb 2027). Built for the HSR community; the owner runs the YouTube channel ihsr.

## Status (2026-12-17): built and live
- Live: https://isee-odyssey-planner.ihsr.workers.dev/ (Cloudflare **Workers** static assets via `wrangler.jsonc`, not Pages; auto-deploys on every push to `main`). Repo: https://github.com/rawin-icarus/isee-odyssey-planner (public). Free plan: static requests unlimited, 3,000 build min/month.
- Everything is on `main` and pushed, including the team-first flow (Roster tab = 6 team boxes, Stages pool = team rows you drop onto stages). The user approved the look and feel.
- Design docs: `docs/superpowers/specs/2026-12-16-isee-odyssey-planner-design.md` (read it first; HoYoLAB import is §3, period data §6), `...-team-first-flow-design.md`, `...-feedback-form-design.md`. Plans in `docs/superpowers/plans/`.
- Feedback form: Worker route `/api/feedback` (Turnstile + honeypot, Resend email, daily cap, over-cap messages kept in KV `isee-feedback`). Day-to-day steps (pause, cap, reading held messages) are in `UPDATING.md` §5. Secrets belong under Settings → Variables and Secrets, never Build variables.
- **Preview characters (2026-12-17):** Upcoming row on the roster: Ellen, Astra Yao (4.8, around 23/12/2026) and Firefly · Afterflare, Trailblazer (Finality), Hearthlorn (5.0), plannable by everyone with a patch chip; shown only in that row (not in My characters, not as a friend pick). New path **Finality** added. **Next step: on each patch day, follow `UPDATING.md` §2 "On each patch day"** (5.0 also needs the Finality key in `PATH_MAP`). Icons came from Game8. Design: `docs/superpowers/specs/2026-12-17-preview-characters-design.md`.
- Local `npm test` also picks up the stale worktree `.claude/worktrees/team-first-flow-627dda` and fails there; run `npx vitest run --exclude ".claude/**"` or remove that worktree.

## How it's built
- Vite + React + TS, dnd-kit, Vitest (test-first), html-to-image, lz-string.
- Style: clean minimal base + HSR gold accents. Use the `.min` CSS from `design/style-options.html` for layout, surfaces and type (grey, thin borders, no ornaments); gold from `.gold` for the active tab, section headings, the route map and the Fortune/Fairwind glow. No serif titles, slanted tabs or diamond dividers.
- Motion and drag-and-drop feel: Emil Kowalski's `apple-design` skill (github.com/emilkowalski/skills), approved by the user for motion only, not the visual style.

## Decisions
- Name "Isee's Odyssey Planner". English only. Dark theme by default, **minimal + gold accents** style (picked 2026-12-16). PC first, phone still works.
- Small "Made by ihsr" channel link in the footer: https://www.youtube.com/@ihsr-q5r (confirmed). Unofficial fan tool disclaimer. No ads.
- Period data lives in JSON files the user edits each period. The user supplied the period 1 data (see design doc §6).

## Roster page layout (decided 2026-12-17, live)
- The roster bar is one slim row: counter, an ⓘ button whose hover/tap tooltip holds the how-to tip (keep tips there; the user found a long inline tip ugly and it pushed the page down), the layout switch, Clear roster, Next.
- Layout switch (PC only, hidden under 900px; choice saved in localStorage `iop.rosterView.v1`):
  - **Stacked (default):** teams on top in 3 columns; the character area is a box that fills the rest of the window and scrolls on its own, so the teams stay in view.
  - **Side by side:** characters left, teams right (sticky column). Drag goes left → right, the same direction as the Stages page (pool left → stages right). Keep that rule app-wide: pick from the left, place on the right.
  - **Never a scrolling box inside a scrolling page** (the user's rule). Stacked: the character box absorbs the banner/footer so the page doesn't scroll; if it would drop below 280px it stops scrolling and the page scrolls instead (`src/ui/roster/fit.ts`). Side by side: the team column has no scrollbar of its own and is only sticky when the window is ≥760px tall.
- Rejected: pinning the bar + teams to the top while the page scrolls (took too much screen height), and teams-left/characters-right (dragging right → left clashed with the Stages page).
- Mockups: `design/roster-tip-options.html`, `design/roster-layout-options.html`, `design/roster-drag-direction.html`.
- Clicking anywhere on a team box selects it. An owned trial character shows twice (trial tile with T, and your own tile with your Eidolon); only one copy can be in the teams, and the other is refused with "X is already in a team". Own copies are stored in `plan.ownTrials` and share links (`ot`).
