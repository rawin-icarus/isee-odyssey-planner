# Stages Point to Teams Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each stage stores only which team it uses and always shows that team's current lineup; teams can be renamed.

**Architecture:** `Plan` gains `stageTeams` and `teamNames`. `plan.slots` stays as a read model, rebuilt in full by `deriveSlots` after every reducer action and in `normalizePlan`, so it can never drift. Single-character stage actions and the `gaps` logic are removed.

**Tech Stack:** Vite + React + TS, dnd-kit, Vitest + Testing Library, lz-string.

**Spec:** `docs/superpowers/specs/2026-12-17-stages-point-to-teams-design.md`

## Global Constraints
- Team name max 20 chars; blank or whitespace = default `Team N` (N = index + 1).
- Over-use is never hidden: stages show the full team; the existing `overUse` problem flags it.
- Old v1/v2 links and saved plans keep opening; legacy stage copies convert with `matchStageTeams` (no overlap or tie → stage empty).
- Run tests with `npx vitest run --dir src` (an old worktree under `.claude/worktrees` adds unrelated failures). `npx tsc -b` must stay clean.

## Review Focus
- A team emptied on page 1 while stages point to it: stages show empty slots, status counts them empty; nothing crashes. (Task 1 test)
- A saved plan whose `stageTeams` names a team index that no longer exists (e.g. 9): treated as none. (Task 1 test)
- Moving a character between teams on page 1 updates both teams' stages at once. (Task 1 test)
- A rename to 25 chars is cut to 20; a rename to "   " shows `Team N`. (Task 1 test)
- Route switch: a team on the unchosen fork stage does not count toward uses (existing `useCount` reads derived slots). (Task 1 test)

---

### Task 1: Plan model, derivation and reducer

**Files:**
- Modify: `src/plan/plan.ts`, `src/test/fixtures.ts`
- Test: `src/plan/plan.test.ts`

**Interfaces:**
- Produces:
  - `Plan.stageTeams: Record<string, number | null>` (every stage id of the layout present), `Plan.teamNames?: string[]` (only when any is non-default); `Plan.gaps` removed.
  - `export const TEAM_NAME_MAX = 20`
  - `export function teamName(plan: Plan, team: number): string`
  - `export function deriveSlots(plan: Plan, period: Period): Plan['slots']` — for each stage, `teams[t][i] ?? null` for `i < stage.slots`; none/out-of-range team → all null.
  - Actions: `{ type: 'placeTeam'; team: number; stageId: string }`, `{ type: 'clearStage'; stageId: string }`, `{ type: 'moveTeam'; from: string; to: string }` (to gets from's team, from becomes null), `{ type: 'swapTeams'; from: string; to: string }`, `{ type: 'clearStages' }`, `{ type: 'renameTeam'; team: number; name: string }`. Removed: `place`, `clear`, `copyTeam`.
  - `planReducer(ctx)` returns plans whose `slots` equal `deriveSlots`; a no-op still returns the same object.
  - `fxPlan(over)` accepts `stageTeams` and fills missing stages with null; `withStages(plan, map: Record<string, number>)` replaces `withSlots` for new tests (keep `withSlots` for legacy-load tests only).

- [ ] **Step 1: Write failing tests** in `plan.test.ts`:
  - `placeTeam then editing the team on page 1 updates the stage` — place Team 1 on '1' and '6', toggle a member out and add another: `slots['1']` and `slots['6']` equal `teams[0]`.
  - `moving a character between teams updates both teams' stages` (`moveTeamSpot`).
  - `an emptied team leaves its stages empty, still pointing to it`.
  - `clearStage, moveTeam, swapTeams and clearStages act on stage teams`.
  - `over-use is shown, not skipped` — Team 1 on 3 played stages: all 3 show it; `findProblems` has `overUse`.
  - `renameTeam caps at 20 and blank means the default` — `teamName` returns `Team 2` for "   ".
  - `normalizePlan: legacy slots convert to stage teams; tie or no overlap → none; unknown team index → none; old gaps ignored`.
  - Replace the gap tests and the `saved plan with a stale stage copy` test with the legacy-conversion test above.
- [ ] **Step 2:** Run `npx vitest run src/plan/plan.test.ts` — expect FAIL (no `stageTeams`).
- [ ] **Step 3: Implement.** Reducer becomes `inner` + wrapper: `next === plan ? plan : { ...next, slots: deriveSlots(next, ctx.period) }`. `toggleRoster`/`setFriend`/`addToTeam` stop touching slots (no `dropEverywhere`, `vacate`, `fillGap`). `clearRoster` keeps `stageTeams`. `normalizePlan`: read `raw.stageTeams` if a record (ints in range, else null); else `matchStageTeams(legacySlots, teams)`; read `teamNames` (strings, trimmed, capped); set `slots = deriveSlots`. Delete `repairStages`.
- [ ] **Step 4:** Run `npx vitest run --dir src src/plan` — PASS. Other files may fail to compile until Tasks 2–4; that is expected.
- [ ] **Step 5:** Commit `feat: stages store a team; lineups are derived from page 1 teams`.

### Task 2: Stage rules trimmed

**Files:** Modify `src/rules/stages.ts`, `src/rules/stages.test.ts`, `src/rules/problems.ts` (unchanged logic; confirm it reads derived slots).

**Interfaces:** Keeps `playedStages`, `isPlayed`, `useCount`, `usesLeft`, `planStatus`, `SlotRef`. Removes `canPlace`, `placeTeamPartial`, `copyTeam`, `moveTeam`, `swapTeams`, `dropTeam` and their tests.

- [ ] **Step 1:** Rewrite `status counts` / `route switch recounts` tests to build plans with `withStages`; delete tests for removed functions.
- [ ] **Step 2:** Remove the functions; `npx vitest run src/rules` — PASS.
- [ ] **Step 3:** Commit `refactor: drop per-character stage placing rules`.

### Task 3: Share link v3

**Files:** Modify `src/plan/share.ts`, `src/plan/share.test.ts`.

**Interfaces:** `Compact` gains `v: 3`, `st: Record<string, number>` (-1 = none), `tn?: string[]` (written only when `plan.teamNames`). `s` is not written for v3. `unpack` accepts v1–v3. `toRaw` maps `st` → `stageTeams` (−1 → null) and `tn` → `teamNames`; v1/v2 pass `slots` for legacy conversion.

- [ ] **Step 1: Tests:** `round trip` (with stage teams and a team name), `v3 key order` (`['v','p','d','r','f','st','rt','n','o']`, `tn` only when set), keep the old-link Stage 1/Stage 6 test but assert Team 4's lineup via `stageTeams['1'] === 3`; tie/no-overlap now open empty (`stageTeams['3'] === null`).
- [ ] **Step 2:** FAIL → implement → `npx vitest run src/plan` PASS.
- [ ] **Step 3:** Commit `feat: share links v3 store stage teams and team names`.

### Task 4: Stages page, Overview and team names UI

**Files:** Modify `src/ui/stages/StagesTab.tsx`, `StageCard.tsx`, `Pool.tsx`, `dnd.ts`, `src/ui/OverviewTab.tsx`, `src/ui/roster/TeamBoxes.tsx`, styles in `src/styles/`; tests `src/ui/stages/StagesTab.test.tsx`, `src/ui/OverviewTab.test.tsx`, `src/ui/RosterTab.test.tsx`.

**Interfaces:** Consumes Task 1 actions and `teamName`. `DragData`/`slotId` drag sources go; slots stay droppable for team drops (`stageOfDrop`). Dropping a stage grip on `POOL_DROP` dispatches `clearStage`.

- [ ] **Step 1: Tests** (delete tests for removed character actions: tap to place, click to remove, select-stage fill, rejected placement, used-up gap):
  - `a filled stage shows its team name and a clear button` — after placing Team 1 on '1': card shows `Team 1`; clicking `Clear stage 1` empties it.
  - `a renamed team shows its name on the stage card and overview`.
  - `clicking a placed character does nothing`.
  - `over-used character shows the warning on every stage it is on`.
  - Roster: `clicking a team name lets you rename it` — click `Rename team 2`, type `Boss DPS`, Enter → heading reads `Boss DPS`; clearing restores `Team 2`.
- [ ] **Step 2:** FAIL → implement: StageCard header shows `teamName` + `×` (`aria-label="Clear stage {id}"`) when `stageTeams[id] != null`; slots render portraits only (no drag, no click). StagesTab keeps pool-team tap/drag and stage-grip drag (`moveTeam` onto empty, `swapTeams` onto filled) and drops `sel`/`active`/`tryPlace`/`gaps`. Pool characters render without tap/drag. Toast on place: `Placed {name} on Stage {id}`. TeamBoxes: name is a button (`aria-label="Rename team N"`) that becomes an input (maxLength 20, Enter/blur saves, Esc cancels); the select-team button keeps the count. Overview row shows the team name before the faces.
- [ ] **Step 3:** `npx vitest run --dir src` all PASS; `npx tsc -b` clean; `npm run build` succeeds.
- [ ] **Step 4:** Check in the browser preview: place, swap, rename, ×, edit page 1 and see stages follow. Screenshot.
- [ ] **Step 5:** Commit `feat: stages follow their team; rename teams; clear a stage with ×`.
