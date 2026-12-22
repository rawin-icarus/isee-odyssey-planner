# Trailblazer: one per roster + path switcher (2026-12-18)

## Why
HoYoLAB import only brings the Trailblazer path that's equipped in game at that moment, and players
change it a lot while building teams. Switching in game and importing again is a pain. The game
treats Trailblazer as one character, so the planner should too. We expect Isee's Odyssey to lock one
path for the whole roster, like the other endgame modes.

## Goals
- **One Trailblazer per roster.** Every Trailblazer card (all paths, both genders, and the upcoming
  Trailblazer (Finality)) counts as the same character. Adding a second one is refused with
  "Only one Trailblazer per roster". This covers the friend pick too.
- **Owning any Trailblazer = owning every released path.** Paths unlock through the story. Released
  means no `preview` tag, so Finality stays its own Upcoming card and is never in the menu.
- **One gender.** Use the gender you own (odd ids are male, even ids female; future paths follow the
  same pattern). If you own both, use the lowest id's gender.
- **Path menu on the card (option A, `design/tb-path-options.html`).** The roster pool shows a single
  Trailblazer card with a small gold path badge. Clicking the badge opens a menu of released paths
  with their elements; banned ones are greyed out with the reason. The placed Trailblazer in a team
  box has the same badge. Picking a path swaps the card **in place**: same team spot, same stages, and
  the 2-use count carries over (it's the same spot). Before you place a Trailblazer, the menu only
  changes which path the pool card shows.
- Eidolon: the imported path keeps its Eidolon. Other paths are "unknown" (no badge).

## Non-goals
- No change to My characters (you can still tick any Trailblazer card there). Changed on 22/12/2026: one card there too, see `2026-12-22-march-7th-path-switch-design.md`.
- No switcher on the Stages tab (stages pick whole teams).

## Approaches considered
- **A, path menu on the card** (picked): shortest pool, switching keeps the spot.
- B, one pool card per path, drag one in to replace: 5 near-identical cards make the pool long.
- C, both: most clutter.

## How (builder's calls)
- `src/data/trailblazer.ts`: `isTrailblazer`, `tbGender`, `releasedPaths(gender)`, and
  `withTrailblazers(owned, catalog)`, which adds the released paths to the owned set next to
  `withPreview` in `usePlanner`.
- Rule in `canAddToRoster` and `canSetFriend`. New plan action `setTrailblazerPath { to }`: replaces
  the Trailblazer in its team spot if `to` is an allowed, eligible, released path.
- Roster pool: other Trailblazer ids are hidden, so only one card shows (the placed one, else the path
  picked in the menu, else the owned one).
- Old saved plans or links with two Trailblazers still load. The problems check flags the second one.
