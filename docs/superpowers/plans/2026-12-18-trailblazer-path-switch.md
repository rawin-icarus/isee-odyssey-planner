# Trailblazer path switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Treat every Trailblazer as one character (one per roster) and let the player change its path from a badge menu on the card.

**Architecture:** A small data module knows which catalog entries are Trailblazers and expands the owned set to every released path. The roster rules and a new plan action enforce one Trailblazer and do the in-place swap. The roster tab shows a single Trailblazer card with a path badge menu.

**Tech Stack:** React + TypeScript + Vite, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-18-trailblazer-path-switch-design.md`

## Global Constraints
- Refusal text: `Only one Trailblazer per roster`.
- "Released" = catalog entry with no `preview`. Trailblazer (Finality) (`pre-tb-finality`) is never in the menu, but counts as a Trailblazer for the rule.
- Gender by id parity: odd = male, even = female. Owning both: the lowest owned Trailblazer id decides.
- Style: minimal + gold accents (`src/styles/tokens.css`); the badge border is `--gold`.

## Review Focus
- Banned path (period 1: Harmony is Imaginary): greyed out in the menu with the reason, can't be picked.
- Clicking the badge must not toggle the card in or out of the roster, or start a drag.
- A Trailblazer that is the friend pick: the menu doesn't swap the friend; the rule still refuses an own Trailblazer.
- An old plan/link with two Trailblazers loads and shows a problem instead of crashing.
- Someone who owns no Trailblazer: no Trailblazer card, no expansion.

---

### Task 1: Trailblazer data helpers

**Files:**
- Create: `src/data/trailblazer.ts`
- Test: `src/data/trailblazer.test.ts`

**Interfaces:**
- Produces:
  - `isTrailblazer(c: Character | undefined): boolean` (name starts with `Trailblazer (`)
  - `releasedPaths(catalog: Catalog, male: boolean): Character[]` (released Trailblazers of that gender, by id)
  - `tbIsMale(owned: Set<string>, catalog: Catalog): boolean | null` (null = owns no released Trailblazer)
  - `withTrailblazers(owned: Set<string>, catalog: Catalog): Set<string>` (new set; adds every released path of the owned gender)

- [ ] **Step 1: Write the failing tests**: `isTrailblazer` is true for 8001 and `pre-tb-finality`, false for 1310. `releasedPaths(catalog, false)` gives ids `['8002','8004','8006','8008','8010']`. `withTrailblazers(new Set(['8006']))` contains all five even ids and not 8001. With `['8007','8002']` the gender is female (8002 is lower). `withTrailblazers(new Set(['1310']))` is unchanged.
- [ ] **Step 2: Run** `npx vitest run src/data/trailblazer.test.ts`, expected FAIL (module missing).
- [ ] **Step 3: Implement** the four functions.
- [ ] **Step 4: Run** the same command, expected PASS.
- [ ] **Step 5: Commit** `feat: Trailblazer helpers (released paths, owned gender)`.

### Task 2: One-Trailblazer rule, path swap action, problem check

**Files:**
- Modify: `src/rules/roster.ts` (`canAddToRoster`, `canSetFriend`), `src/plan/plan.ts` (new action), `src/rules/problems.ts`
- Test: `src/rules/roster.test.ts`, `src/plan/plan.test.ts`, `src/rules/problems.test.ts`

**Interfaces:**
- Consumes: `isTrailblazer`, `releasedPaths`.
- Produces: `PlanAction` `{ type: 'setTrailblazerPath'; to: string }`, `ProblemKind` `'twoTrailblazers'`, `otherTrailblazer(plan: Plan, charId: string, catalog: Catalog): string | null` exported from `src/rules/roster.ts`.

- [ ] **Step 1: Write the failing tests**:
  - roster: with 8006 in the roster, `canAddToRoster(…, '8008')` fails with `Only one Trailblazer per roster`; with `pre-tb-finality` in the roster, adding 8002 fails; with 8006 as friend, adding 8008 fails; `canSetFriend(…, '8008')` with 8006 in the roster fails the same way.
  - plan: with 8008 at team 2 spot 3 and team 2 on stage s1, `setTrailblazerPath { to: '8010' }` puts 8010 at team 2 spot 3, `stageTeams` unchanged, s1 slots show 8010. Swapping to a banned path (8006 in period 1), a preview id, an unowned id or a non-Trailblazer returns the same plan object. No own Trailblazer in the roster (only as friend) returns the same plan.
  - problems: a plan whose teams hold 8006 and 8008 gives one `twoTrailblazers` problem on the second one, message `Only one Trailblazer per roster`.
- [ ] **Step 2: Run** `npx vitest run src/rules src/plan`, expected FAIL.
- [ ] **Step 3: Implement**. `otherTrailblazer` returns a Trailblazer id already in `rosterMembers(plan)` other than `charId`. The action finds the own-roster Trailblazer with `teamOf` and uses `setSpot` + `withTeams`. It checks `to` is in `releasedPaths`, in `owned`, and passes `eligibility`.
- [ ] **Step 4: Run** `npx vitest run`, expected all PASS.
- [ ] **Step 5: Commit** `feat: one Trailblazer per roster; swap Trailblazer path in place`.

### Task 3: Owned expansion, single pool card, path badge menu

**Files:**
- Create: `src/ui/roster/PathMenu.tsx`
- Modify: `src/ui/usePlanner.ts` (wrap `owned$` with `withTrailblazers`), `src/ui/RosterTab.tsx` (single Trailblazer in `mine`, badge on pool card), `src/ui/roster/TeamBoxes.tsx` (badge on the placed card), `src/ui/Portrait.tsx` (render `children`), `src/styles/app.css`
- Test: `src/ui/RosterTab.test.tsx`

**Interfaces:**
- Consumes: Task 1 helpers, `setTrailblazerPath`.
- Produces: `PathMenu({ current: string; catalog; period; owned: Set<string>; onPick(id: string): void })`, a gold round badge button (`aria-label="Change Trailblazer path"`) that opens a listbox of `releasedPaths`, each row with path icon, path name and element; ineligible rows are `aria-disabled` with the `eligibility` reason.

- [ ] **Step 1: Write the failing tests** (RosterTab, owned = `{ '8006': 2 }`, period 1):
  - The pool shows exactly one Trailblazer card.
  - Clicking `Change Trailblazer path` lists 5 paths; Harmony is disabled with `Imaginary is banned`; Finality isn't listed.
  - Picking Remembrance with no Trailblazer placed changes the pool card to Trailblazer (Remembrance) and the roster stays empty.
  - With Trailblazer (Elation) placed in team 1, picking Destruction from the team card's badge puts 8002 in the same spot.
  - Clicking the badge doesn't add the card to the roster.
- [ ] **Step 2: Run** `npx vitest run src/ui/RosterTab.test.tsx`, expected FAIL.
- [ ] **Step 3: Implement**. The pool's single card: the own-roster Trailblazer, else the path picked in the menu (component state), else the lowest owned released id. Hide other Trailblazer ids from `mine`. Badge `stopPropagation` on pointerdown and click; the menu closes on Escape and outside click.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc -b`, expected PASS with no type errors.
- [ ] **Step 5: Commit** `feat: Trailblazer path badge menu on the roster card`.

### Task 4: Verify and ship
- [ ] Browser preview (`planner`): import-like owned with one Trailblazer, switch paths in the pool and in a team, check the banned row, check the console has no new errors, take a screenshot.
- [ ] Note the feature in `CLAUDE.md` status; merge to `main` and push (auto-deploys).
