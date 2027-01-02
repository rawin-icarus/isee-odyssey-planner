# Isee's Odyssey Planner

Free community website for planning Honkai: Star Rail's **Isee's Odyssey** mode (replaces Pure Fiction in v5.0, around Feb 2027). Built for the HSR community; the owner runs the YouTube channel ihsr.

## Status (2026-12-22): built and live
- Live: https://isee-odyssey-planner.ihsr.workers.dev/ (Cloudflare **Workers** static assets via `wrangler.jsonc`, not Pages; auto-deploys on every push to `main`). Repo: https://github.com/rawin-icarus/isee-odyssey-planner (public). Free plan: static requests unlimited, 3,000 build min/month.
- Design docs: `docs/superpowers/specs/2026-12-16-isee-odyssey-planner-design.md` (read it first; HoYoLAB import is §3, period data §6), `...-team-first-flow-design.md`, `...-feedback-form-design.md`. Plans in `docs/superpowers/plans/`.
- Feedback form: Worker route `/api/feedback` (Turnstile + honeypot, Resend email, daily cap, over-cap messages kept in KV `isee-feedback`). Day-to-day steps (pause, cap, reading held messages) are in `UPDATING.md` §5. Secrets belong under Settings → Variables and Secrets, never Build variables.
- **Preview characters (2026-12-17):** Upcoming roster row for unreleased characters (design: `docs/superpowers/specs/2026-12-17-preview-characters-design.md`). **On each patch day follow `UPDATING.md` §2**; 5.0 also needs the Finality key in `PATH_MAP`.
- **Light cones (2026-12-22):** corner picture on characters, one popup for Eidolon + light cone (design: `docs/superpowers/specs/2026-12-22-light-cones-design.md`). Yours are saved apart from the plan; the friend's and trial ones are in the plan.
- **Custom enemies (2026-12-28):** the "Custom bans" mode is now "Custom": players also pick each stage's enemy (36 bosses, 43 elites, or a "?" they name). **Never leaked data from us**: no preset line-up, only enemies that ran in an endgame mode (design: `docs/superpowers/specs/2026-12-28-custom-enemies-design.md`; after each patch run `npm run data:enemies`, `UPDATING.md` §3).
- **Custom Trial, Fortune and Fairwind (2027-01-02):** in Custom, players pick these three lists too, each at most as long as the real period's (design: `docs/superpowers/specs/2027-01-02-custom-special-characters-design.md`). Nobody leaves a team when a list changes. Never a leaked list from us.
- **Extras (2026-12-25):** optional row of 8 more characters on Roster (24 → 32; shown by default since 28/12/2026, Remove hides it for good) that stand in on single stages (design: `docs/superpowers/specs/2026-12-25-extras-design.md`). Leaked enemies and buffs were left out.

## Checking a change
Run the `verify` skill (`.claude/skills/verify/`) before calling a change done or pushing.

## How it's built
- Style: clean minimal base + HSR gold accents. Use the `.min` CSS from `design/style-options.html` for layout, surfaces and type (grey, thin borders, no ornaments); gold from `.gold` for the active tab, section headings, the route map and the Fortune/Fairwind glow. No serif titles, slanted tabs or diamond dividers.
- Motion and drag-and-drop feel: Emil Kowalski's `apple-design` skill (github.com/emilkowalski/skills), approved by the user for motion only, not the visual style.

## Decisions
- **Site icon and Google Search (2026-12-31, pushed to main as `08c72e3`).** The user chose M2 “Cut Gold” based on their supplied SVG path. Use `public/favicon.svg` as the master. Regenerate `public/favicon.png` (96×96) and `public/apple-touch-icon.png` (180×180) with Sharp if it changes.
- Google showed “Cloudflare” and a globe. `index.html` now links the icons, requests “Isee's Odyssey Planner” via WebSite JSON-LD and `og:site_name`, adds Honkai: Star Rail to the title, and describes roster planning and sharing. Keep `og:url` omitted so shared plans retain their links. The build, 710 tests and desktop/mobile icon checks passed locally. Deployed and checked live on 31/12/2026. Google had indexed the site but still showed the old version that day; the user chose to wait for its next visit rather than set up Search Console.
- Name "Isee's Odyssey Planner". English only. Dark theme by default, **minimal + gold accents** style (picked 2026-12-16). PC first, phone still works.
- Small "Made by ihsr" channel link in the footer: https://www.youtube.com/@ihsr-q5r (confirmed). Unofficial fan tool disclaimer. No ads.
- Period data lives in JSON files the user edits each period. The user supplied the period 1 data (see design doc §6).

## Layout rules (the user's, 2026-12-17)
- When you change how a character, enemy or team looks or behaves, check every place it appears (Roster, Stages, Overview, My Characters, shared images and links, phone). Say which ones you left out. (Added 02/01/2027: the user had to ask for the missing pages several times.)
- Never a scrolling box inside a scrolling page.
- Pick from the left, place on the right, on every page (Roster and Stages). Roster's default Stacked view (teams on top) is the approved exception.
- How-to tips go in the ⓘ hover/tap tooltip, not inline (a long inline tip looked ugly and pushed the page down).
- Rejected roster layouts, don't re-propose: pinning bar + teams to the top while the page scrolls (too tall); teams left / characters right (drag direction clashed with Stages).
- `design/`: only `style-options.html` (the style reference) stays, and only it is in Git. Make option mockups there while the user is choosing, write the choice in the design doc, and once the feature is live ask to move them to the Recycle Bin. Older docs name mockups that were removed on 22/12/2026.
