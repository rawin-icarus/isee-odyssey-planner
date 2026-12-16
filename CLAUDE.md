# Isee's Odyssey Planner

Free community website for planning Honkai: Star Rail's **Isee's Odyssey** mode (replaces Pure Fiction in v5.0, around Feb 2027). Built for the HSR community; the owner runs the YouTube channel ihsr.

## Status (2026-12-16)
- Design **approved**: `docs/superpowers/specs/2026-12-16-isee-odyssey-planner-design.md`. Read it first.
- Mockups are in `design/`: `layout-options.html` (layout **A** chosen) and `enemy-options.html` (option **C** chosen).
- Team-first flow (2026-12-16, branch `claude/team-first-flow-627dda`, not yet merged): Roster tab = 6 team boxes, Stages pool = team rows you drop onto stages. Spec `docs/superpowers/specs/2026-12-16-team-first-flow-design.md`, plan `docs/superpowers/plans/2026-12-16-team-first-flow.md`.
- Built (2026-12-16): all 16 plan tasks plus many UI tweaks from the user's own testing, on git branch `main`, pushed to GitHub. 179 tests. The user approved the look and feel.

## Next steps, in order
1. ~~Style mockups~~ Done 2026-12-16: `design/style-options.html`. Final pick: **clean minimal base + HSR gold accents**. Use the `.min` CSS from that file for layout, surfaces and type (grey, thin borders, no ornaments). Use gold from `.gold` for the active tab, section headings, the route map and the Fortune/Fairwind glow. No serif titles, slanted tabs or diamond dividers.
2. ~~HoYoLAB import check~~ Done 2026-12-16. Findings and decisions (owned + Eidolon, paste or drop a file) are in the design doc §3.
3. ~~Design doc update + plan~~ Done 2026-12-16. Plan: `docs/superpowers/plans/2026-12-16-isee-odyssey-planner.md` (16 tasks; light HTML copy next to it, regenerate after edits). Waiting on the user's review and choice of execution method.
4. ~~Build~~ Done 2026-12-16. Build test-first (Vite + React + TS, dnd-kit, Vitest, html-to-image, lz-string). For animation and drag-and-drop feel, the user approved using Emil Kowalski's `apple-design` skill (github.com/emilkowalski/skills). Read it before installing, and use it for motion only, not for the visual style.
5. ~~Deploy~~ Done 2026-12-16. Live: https://isee-odyssey-planner.ihsr.workers.dev/ (Cloudflare **Workers** static assets via `wrangler.jsonc`, not Pages; auto-deploys on every push to `main`). Repo: https://github.com/rawin-icarus/isee-odyssey-planner (public). Free plan: static requests unlimited, 3,000 build min/month.

6. ~~Feedback form~~ Done and live 2026-12-16 (merged to `main`; test email confirmed). Spec `docs/superpowers/specs/2026-12-16-feedback-form-design.md`, plan `docs/superpowers/plans/2026-12-16-feedback-form.md`. Worker route `/api/feedback` (Turnstile + honeypot, Resend email, daily cap, over-cap messages kept in KV `isee-feedback`). Setup and day-to-day steps (pause, cap, reading held messages) are in `UPDATING.md` §5. Turnstile widget, Resend and Worker runtime secrets are set up. Settings belong under Settings → Variables and Secrets, never Build variables.

## Decisions
- Name "Isee's Odyssey Planner". English only. Dark theme by default, **minimal + gold accents** style (picked 2026-12-16). PC first, phone still works.
- Small "Made by ihsr" channel link in the footer: https://www.youtube.com/@ihsr-q5r (confirmed). Unofficial fan tool disclaimer. No ads.
- Period data lives in JSON files the user edits each period. The user supplied the period 1 data (see design doc §6).
