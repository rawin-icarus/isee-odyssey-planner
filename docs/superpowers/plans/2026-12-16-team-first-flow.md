# Team-first Planning Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Roster tab into 6 team boxes of 4 and let players drop whole teams onto stages, while single-character stage edits keep working.

**Architecture:** The plan gains `teams` (the source of truth for who is in the roster). `plan.roster` stays, but the reducer always re-derives it from `teams` (friend excluded), so every existing rule function (`rosterMembers`, `canPlace`, `findProblems`, …) keeps working unchanged. Pure team helpers live in a new `src/rules/teams.ts`. A partial team placement rule sits next to `placeTeam` in `src/rules/stages.ts`. The share link keeps its fields; `r` is written in team order with `''` for empty spots.

**Tech Stack:** Vite + React 19 + TypeScript (strict), @dnd-kit/core, lz-string, Vitest + @testing-library/react + user-event. Plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-16-team-first-flow-design.md` (HTML copy next to it). Read §5 (screens), §6 (data), §7 (small calls).

## Global Constraints

- Exactly `teamCount = ceil(layout.roster / teamSize)` boxes, `teamSize = max(stage.slots)` → 6 × 4 for D4. Never hard-code 6 or 4 in code.
- A character is in at most one team spot. Uses stay counted per character (max 2, from `maxUses`).
- Existing rules unchanged: 24 cap via `rosterCount`, bans/Fairwind via `eligibility`, trials always eligible, one friend, no duplicate in a stage, unchosen fork route doesn't count.
- **Flag, never delete:** old saved plans and old share links load with nothing lost; extra characters beyond 24 spots go into extra boxes (Team 7…), not dropped.
- Share link shape `#plan=<lz-string>` and its field names stay as they are. Teams are never a separate link.
- Stage slots: click = remove, drag = move/swap (unchanged).
- Toast copy: `Placed Team {n} on Stage {id}`; with skips append ` · {name}: {reason}` per skipped character, joined by ` · `. Full team box: `Team {n} is full`.
- Style: minimal + gold. Selected team box / selected team row = gold outline (`--gold` tokens already in `src/styles/tokens.css`). Motion: stagger 35 ms, 180 ms per slot, `cubic-bezier(.2,.8,.2,1)`; none under `prefers-reduced-motion: reduce`.
- Branch `claude/team-first-flow-627dda`. Never push to `main` (auto-deploys). Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Before Task 1:** merge the latest local `main` (feedback form, live since `aee3465`) into this branch, then run `npm install` and `npm test` (expected: all pass). Main added `currentPlanLink` in `src/plan/share.ts` (a wrapper over `shareUrl`, untouched by Task 3) and `worker/` tests running in Node (`src/test/setup.ts` skips DOM cleanup there).

## Review Focus

1. **An old saved plan or old share link with a friend and a full 24 roster** — must open with all 24 + friend in boxes (friend in Team 7 if the 6 are full), never losing anyone. Test in Task 1.
2. **Removing a character who is in a team and on stages** (tap in a box, tap in the grid, Clear roster) — must clear the spot, the roster and every stage slot. Test in Task 2.
3. **Changing the friend while they're in Team 3, spot 2** — the new friend takes exactly that spot; the old one leaves every stage. Test in Task 2.
4. **Dropping a team on the unchosen fork route (7B while 7A is played)** — must place everyone without using up uses. Test in Task 4.
5. **Tapping a team row, then tapping a stage slot (not the card header) on a phone** — must place the team, not remove the slot's occupant. Test in Task 7.

---

### Task 1: Teams in the plan model, migration and fixtures

**Files:**
- Create: `src/rules/teams.ts`, `src/rules/teams.test.ts`
- Modify: `src/plan/plan.ts`, `src/plan/plan.test.ts`, `src/test/fixtures.ts`

**Interfaces:**
- Produces (`src/rules/teams.ts`):
  - `type Teams = (string | null)[][]`
  - `interface SpotRef { team: number; spot: number }`
  - `teamShape(layout: DifficultyLayout): { count: number; size: number }`
  - `packTeams(ids: string[], shape: { count: number; size: number }, start?: Teams): Teams` — fills `ids` (skipping ones already present and empty strings) into the first empty spots of `start` (default: empty boxes), appending extra boxes of `size` when full.
  - `rosterFromTeams(teams: Teams, friend: string | null): string[]` — non-null ids in team order, friend excluded.
  - `teamOf(teams: Teams, charId: string): SpotRef | null`
  - `firstEmpty(teams: Teams, team?: number): SpotRef | null` — in that team only if given, else the first box with room.
- Produces (`src/plan/plan.ts`): `Plan.teams: Teams` (required). `emptyPlan` returns `teamShape` empty boxes. `normalizePlan` accepts `raw.teams` (array of arrays of string|null|''), keeps at most `count` boxes plus overflow, dedupes, then packs any `raw.roster` id and `raw.friend` missing from it; finally `roster = rosterFromTeams(teams, friend)`.
- Produces (`src/test/fixtures.ts`): `fxPlan(over)` — when `over.teams` is absent, `teams = packTeams([...(over.roster ?? []), ...(over.friend ? [over.friend] : [])], {count: 6, size: 4})`.

- [ ] **Step 1: Write failing tests in `src/rules/teams.test.ts`**

```ts
const shape = { count: 6, size: 4 }
test('teamShape of D4 is 6 × 4', () => expect(teamShape(fx.period.difficulties['4'])).toEqual(shape))
test('packTeams fills in order, 4 per box', () => {
  const t = packTeams(fxIds(6), shape)
  expect(t).toHaveLength(6)
  expect(t[0]).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(t[1]).toEqual(['c05', 'c06', null, null])
})
test('packTeams never drops: 25 ids make a 7th box', () => {
  const t = packTeams(fxIds(25), shape)
  expect(t).toHaveLength(7)
  expect(t[6]).toEqual(['c25', null, null, null])
})
test('packTeams skips duplicates and blanks, fills gaps of start', () => {
  const start = [['a', null, 'b', null], ...Array.from({ length: 5 }, () => [null, null, null, null])]
  expect(packTeams(['b', '', 'c'], shape, start)[0]).toEqual(['a', 'c', 'b', null])
})
test('rosterFromTeams excludes the friend', () =>
  expect(rosterFromTeams([['a', 'f', null, 'b']], 'f')).toEqual(['a', 'b']))
test('firstEmpty in a given team or the first with room', () => {
  const t = packTeams(fxIds(5), shape)
  expect(firstEmpty(t)).toEqual({ team: 1, spot: 1 })
  expect(firstEmpty(t, 0)).toBeNull()
  expect(teamOf(t, 'c05')).toEqual({ team: 1, spot: 0 })
})
```

- [ ] **Step 2: Add failing tests to `src/plan/plan.test.ts`**

```ts
test('emptyPlan has 6 empty team boxes', () =>
  expect(emptyPlan(fx.period).teams).toEqual(Array.from({ length: 6 }, () => [null, null, null, null])))
test('old saved plan without teams packs roster then friend, nothing lost', () => {
  const raw = { ...fxPlan({ roster: fxIds(24), friend: 'kafka' }), teams: undefined }
  const p = normalizePlan(raw, fx.period)!
  expect(p.teams.slice(0, 6).flat()).toEqual(fxIds(24))
  expect(p.teams[6][0]).toBe('kafka')
  expect(p.roster).toEqual(fxIds(24))
})
test('saved teams round-trip with their gaps', () => {
  const teams = [['c01', null, 'c02', null], ...Array.from({ length: 5 }, () => [null, null, null, null])]
  const p = normalizePlan({ ...fxPlan(), teams, roster: ['c01', 'c02'] }, fx.period)!
  expect(p.teams[0]).toEqual(['c01', null, 'c02', null])
})
```

- [ ] **Step 3: Run `npx vitest run src/rules/teams.test.ts src/plan/plan.test.ts`** — Expected: FAIL (module `./teams` not found / `teams` undefined).

- [ ] **Step 4: Implement `src/rules/teams.ts`, add `teams` to `Plan`/`emptyPlan`/`normalizePlan`, update `fxPlan`.** `teamShape.size` = `Math.max(...layout.stages.map(s => s.slots))`. In `normalizePlan`, treat `''` as empty.

- [ ] **Step 5: Run `npm test`** — Expected: all pass (existing tests still pass because `fxPlan` packs teams).

- [ ] **Step 6: Commit** — `git commit -m "feat: teams in the plan model with migration from old plans"` (files above).

---

### Task 2: Reducer team actions

**Files:**
- Modify: `src/plan/plan.ts`, `src/plan/plan.test.ts`

**Interfaces:**
- Consumes: Task 1 helpers.
- Produces new/changed `PlanAction`s:
  - `{ type: 'addToTeam'; charId: string; team?: number; spot?: number }` — fails (same plan) if the char is already in a team, `canAddToRoster` fails, or there's no room. `spot` given but filled → first empty spot of that team. `team` given but full → same plan.
  - `{ type: 'toggleRoster'; charId }` — remove: clears its team spot + stages (as today). Add: same as `addToTeam` with no team.
  - `{ type: 'moveTeamSpot'; from: SpotRef; to: SpotRef }` — move onto empty, swap onto filled; stages untouched.
  - `{ type: 'setFriend'; charId: string | null; team?: number }` — new friend takes the old friend's spot if any, else `firstEmpty(teams, team)` then `firstEmpty(teams)`; null clears the spot.
  - Every action that changes `teams` sets `roster = rosterFromTeams(teams, friend)`.
- Produces: exported `canAddToTeam(plan, period, catalog, owned, charId, team?): Result` in `src/plan/plan.ts` (reasons: existing roster reasons, or `Team {team+1} is full`) for the UI's toasts.

- [ ] **Step 1: Write failing tests**

```ts
test('addToTeam fills the chosen team, roster follows team order', () => {
  let p = reduce(fxPlan(), { type: 'addToTeam', charId: 'ff', team: 2 })
  p = reduce(p, { type: 'addToTeam', charId: 'kafka' })
  expect(p.teams[0][0]).toBe('kafka'); expect(p.teams[2][0]).toBe('ff')
  expect(p.roster).toEqual(['kafka', 'ff'])
})
test('addToTeam on a full team returns the same plan', () => {
  const p = fxPlan({ teams: [['a', 'b', 'c', 'd'], ...Array.from({ length: 5 }, () => [null, null, null, null])], roster: ['a', 'b', 'c', 'd'] })
  expect(reduce(p, { type: 'addToTeam', charId: 'kafka', team: 0 })).toBe(p)
})
test('removing a teamed character clears spot, roster and stages', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka'], '4': [null, 'kafka'] })
  const r = reduce(p, { type: 'toggleRoster', charId: 'kafka' })
  expect(r.teams[0]).toEqual([null, 'ff', null, null])
  expect(r.slots['1'][0]).toBeNull(); expect(r.slots['4'][1]).toBeNull()
})
test('moveTeamSpot swaps between teams and leaves stages alone', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01', 'c02', 'c03'] }), { '1': ['kafka'] })
  const r = reduce(p, { type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 1, spot: 0 } })
  expect(r.teams[0][0]).toBe('c03'); expect(r.teams[1][0]).toBe('kafka')
  expect(r.slots['1'][0]).toBe('kafka')
})
test('changing the friend reuses their spot and clears the old friend from stages', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[2][1] = 'kafka'
  const p = withSlots(fxPlan({ friend: 'kafka', teams }), { '1': ['kafka'] })
  const r = reduce(p, { type: 'setFriend', charId: 'ff' })
  expect(r.teams[2][1]).toBe('ff'); expect(r.slots['1'][0]).toBeNull(); expect(r.roster).toEqual([])
})
test('clearing the friend empties their spot', () => {
  const r = reduce(fxPlan({ friend: 'kafka' }), { type: 'setFriend', charId: null })
  expect(r.teams.flat().filter(Boolean)).toEqual([])
})
```

- [ ] **Step 2: Run `npx vitest run src/plan/plan.test.ts`** — Expected: FAIL (unknown action types / wrong teams).
- [ ] **Step 3: Implement the actions and `canAddToTeam`.** Reuse `dropEverywhere` for removals.
- [ ] **Step 4: Run `npm test`** — Expected: PASS (including existing `RosterTab` tests: click-to-add now fills Team 1).
- [ ] **Step 5: Commit** — `feat: reducer actions for team boxes`.

---

### Task 3: Share link keeps teams

**Files:**
- Modify: `src/plan/share.ts`, `src/plan/share.test.ts`

**Interfaces:**
- Consumes: `Plan.teams`, Task 1 `normalizePlan`.
- Produces: `encodePlan` writes `r = plan.teams.flat().map(id => id ?? '')` (friend included at its spot); `toRaw` sets `teams` = `r` chunked by 4 with `''` → null, and `roster = r.filter(Boolean)`. All other fields unchanged.

- [ ] **Step 1: Write failing tests**

```ts
test('teams survive a share link round trip, gaps and friend spot included', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['c01', null, 'kafka', 'c02']; teams[3][3] = 'c03'
  const plan = fxPlan({ teams, friend: 'kafka', roster: ['c01', 'c02', 'c03'] })
  const back = decodePlan(encodePlan(plan), [fx.period])!
  expect(back.teams).toEqual(teams); expect(back.friend).toBe('kafka'); expect(back.roster).toEqual(['c01', 'c02', 'c03'])
})
test('an old link (flat roster, friend only in f) packs in order', () => {
  const old = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 1, p: 'fx', d: '4', r: ['c01', 'c02', 'c03', 'c04', 'c05'], f: 'kafka', s: {}, rt: {}, n: {} }))
  const p = decodePlan(old, [fx.period])!
  expect(p.teams[0]).toEqual(['c01', 'c02', 'c03', 'c04']); expect(p.teams[1]).toEqual(['c05', 'kafka', null, null])
})
```

- [ ] **Step 2: Run `npx vitest run src/plan/share.test.ts`** — Expected: FAIL.
- [ ] **Step 3: Implement in `encodePlan` / `toRaw`.**
- [ ] **Step 4: Run `npm test`** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: share link keeps team order`.

---

### Task 4: Partial team placement rule and action

**Files:**
- Modify: `src/rules/stages.ts`, `src/rules/stages.test.ts`, `src/plan/plan.ts`, `src/plan/plan.test.ts`

**Interfaces:**
- Produces (`src/rules/stages.ts`): `placeTeamPartial(plan, period, catalog, team: (string | null)[], to: string): { ok: true; plan: Plan; skipped: { charId: string; reason: string }[] } | { ok: false; reason: string }` — replaces stage `to`, spot i → slot i, places each member that passes `canPlace`, leaves the slot null otherwise. Unknown stage → `{ ok: false, reason: 'Pick a different stage' }`.
- Produces action `{ type: 'placeTeam'; team: number; stageId: string }` → applies `placeTeamPartial(plan.teams[team])`.

- [ ] **Step 1: Write failing tests**

```ts
test('placeTeamPartial places who can go and reports the used-up one', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01', 'c02'] }), { '1': ['c02'], '2': ['c02'] })
  const r = placeTeamPartial(p, fx.period, fx.catalog, ['kafka', 'ff', 'c01', 'c02'], '4')
  expect(r.ok && r.plan.slots['4']).toEqual(['kafka', 'ff', 'c01', null])
  expect(r.ok && r.skipped).toEqual([{ charId: 'c02', reason: 'No uses left' }])
})
test('placeTeamPartial on the unchosen fork route uses no uses', () => {
  const p = withSlots(fxPlan({ roster: ['c02'] }), { '1': ['c02'], '2': ['c02'] })
  const r = placeTeamPartial(p, fx.period, fx.catalog, ['c02', null, null, null], '7B')
  expect(r.ok && r.plan.slots['7B'][0]).toBe('c02'); expect(r.ok && r.skipped).toEqual([])
})
test('placeTeam action replaces the stage from a team box', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '3': ['c09'] })
  expect(reduce(p, { type: 'placeTeam', team: 0, stageId: '3' }).slots['3']).toEqual(['kafka', 'ff', null, null])
})
```

- [ ] **Step 2: Run `npx vitest run src/rules/stages.test.ts src/plan/plan.test.ts`** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: place a team on a stage, skipping used-up members`.

---

### Task 5: Roster tab team boxes (tap flow)

**Files:**
- Create: `src/ui/roster/TeamBoxes.tsx`
- Modify: `src/ui/RosterTab.tsx`, `src/ui/RosterTab.test.tsx`, `src/ui/Portrait.tsx` (+ `Portrait.test.tsx`), `src/styles/app.css`

**Interfaces:**
- Consumes: actions from Task 2, `canAddToTeam`.
- Produces: `TeamBoxes({ plan, period, catalog, owned, selected: number | null, onSelect(team: number | null), onRemove(charId), dnd?: boolean })`. Each box is `role="group"` `aria-label="Team {n}"` with a select button `aria-label="Select team {n}"` `aria-pressed`. Each filled spot is a button `aria-label="Team {n} spot {s}: {name}"`; empty: `Team {n} spot {s}, empty`. Header shows `{filled}/{size}`.
- Produces: `Portrait` prop `team?: number` → badge `<span className="b-team">{team}</span>`, appended to the accessible label as `in team {team}`.
- RosterTab: state `selectedTeam: number | null`. Grid/trial tile click on an unpicked char → `addToTeam { team: selectedTeam ?? undefined }` (toast `canAddToTeam` reason on failure); when that fills the selected box, select the next box with room (or null). Click on a picked char or a box spot → `toggleRoster` (remove). Friend pick → `setFriend { team: selectedTeam ?? undefined }`. Help text: `Tap a team, then tap characters to fill it.` Layout: 3 columns ≥ 900 px, 2 below.

- [ ] **Step 1: Write failing tests in `RosterTab.test.tsx`**

```ts
test('tapping a character fills Team 1 and shows the team badge', async () => {
  const user = setup(['kafka'])
  await user.click(screen.getByRole('button', { name: /^kafka-name/ }))
  expect(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^kafka-name/ })).toHaveAccessibleName(/in team 1/)
})
test('selected team gets filled, then selection moves on', async () => {
  const user = setup(fxIds(5))
  await user.click(screen.getByRole('button', { name: 'Select team 3' }))
  for (const id of fxIds(5)) await user.click(screen.getByRole('button', { name: new RegExp(`^${id}-name`) }))
  expect(screen.getByRole('button', { name: 'Team 3 spot 4: c04-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Team 4 spot 1: c05-name' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Select team 4' })).toHaveAttribute('aria-pressed', 'true')
})
test('tapping a spot removes the character from the roster', async () => {
  const user = setup(['kafka'], fxPlan({ roster: ['kafka'] }))
  await user.click(screen.getByRole('button', { name: 'Team 1 spot 1: kafka-name' }))
  expect(screen.getByRole('button', { name: 'Team 1 spot 1, empty' })).toBeInTheDocument()
  expect(screen.getByText('0/24')).toBeInTheDocument()
})
test('friend goes into the selected team', async () => {
  const user = setup([])
  await user.click(screen.getByRole('button', { name: 'Select team 2' }))
  await user.click(screen.getByRole('button', { name: 'Pick a friend character' }))
  await user.click(screen.getByRole('button', { name: /^kafka-name/ }))
  expect(screen.getByRole('button', { name: 'Team 2 spot 1: kafka-name' })).toBeInTheDocument()
})
```

- [ ] **Step 2: Run `npx vitest run src/ui/RosterTab.test.tsx`** — Expected: FAIL.
- [ ] **Step 3: Implement `TeamBoxes`, the `Portrait` badge and the RosterTab wiring; CSS for `.team-boxes`, `.team-box`, `.team-box.selected` (gold outline), `.spot.empty` (dashed).**
- [ ] **Step 4: Run `npm test`** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: roster tab builds 6 teams by tapping`.

---

### Task 6: Roster tab drag and drop

**Files:**
- Create: `src/ui/roster/dnd.ts`
- Modify: `src/ui/roster/TeamBoxes.tsx`, `src/ui/RosterTab.tsx`, `src/ui/RosterTab.test.tsx`

**Interfaces:**
- Produces (`src/ui/roster/dnd.ts`): `gridDragId(charId)` = `grid:{id}`, `spotId(ref: SpotRef)` = `spot:{team}:{spot}`, `parseSpotId(id): SpotRef | null`, `ROSTER_GRID_DROP = 'roster-grid'`, `type RosterDrag = { charId: string; fromSpot?: SpotRef }`.
- RosterTab wraps content in its own `DndContext` (same sensors as `StagesTab`: pointer distance 4, touch delay 150/tolerance 5, keyboard). Drop rules: grid → spot = `addToTeam { team, spot }`; spot → spot = `moveTeamSpot`; spot → grid area = `toggleRoster` (remove). Failed add → toast the `canAddToTeam` reason. `DragOverlay` shows the portrait (180 ms drop animation, existing ease).

- [ ] **Step 1: Write failing unit tests for `parseSpotId` and an `onDragEnd` handler exported as `rosterDropAction(data: RosterDrag, overId: string): PlanAction | null`**

```ts
test('rosterDropAction maps drops to actions', () => {
  expect(rosterDropAction({ charId: 'kafka' }, 'spot:2:1')).toEqual({ type: 'addToTeam', charId: 'kafka', team: 2, spot: 1 })
  expect(rosterDropAction({ charId: 'kafka', fromSpot: { team: 0, spot: 0 } }, 'spot:1:3'))
    .toEqual({ type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 1, spot: 3 } })
  expect(rosterDropAction({ charId: 'kafka', fromSpot: { team: 0, spot: 0 } }, 'roster-grid')).toEqual({ type: 'toggleRoster', charId: 'kafka' })
  expect(rosterDropAction({ charId: 'kafka' }, 'roster-grid')).toBeNull()
})
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement ids, `rosterDropAction` (in `src/ui/roster/dnd.ts`) and the draggable/droppable wiring.**
- [ ] **Step 4: Run `npm test`** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: drag characters into and between team boxes`.

---

### Task 7: Stages pool as team rows, drag or tap a team onto a stage

**Files:**
- Modify: `src/ui/stages/Pool.tsx`, `src/ui/stages/StagesTab.tsx`, `src/ui/stages/StageCard.tsx`, `src/ui/stages/dnd.ts`, `src/ui/stages/StagesTab.test.tsx`, `src/styles/app.css`

**Interfaces:**
- Consumes: `placeTeam` action, `placeTeamPartial` (for the toast before dispatching).
- Produces (`dnd.ts`): `type PoolTeamDrag = { poolTeam: number }`, `poolTeamDragId(team)` = `pool-team:{team}`.
- Pool renders one row per team (`role="group"` `aria-label="Team {n}"`) with a grip button `aria-label="Place team {n}"` `aria-pressed` (draggable, data `PoolTeamDrag`), then the existing `PoolItem`s for filled spots and faint placeholders for empty ones. Filters dim non-matching portraits instead of hiding them. Pool props add `selectedTeam: number | null`, `onTapTeam(team: number)`.
- StagesTab: state `selTeam`. Tapping a grip toggles it (clears `sel`/`active`). While `selTeam !== null`, `selectStage(id)` and `tapSlot(ref)` place the team on that stage instead. Escape clears it. Drag end with `PoolTeamDrag` over a slot or card → place. Both paths call one `placeFromTeam(team, stageId)` which runs `placeTeamPartial` for the toast, dispatches `placeTeam`, sets `gaps` (skipped slot refs, cleared after 1400 ms) and `justPlaced` (`stageId`, cleared after 600 ms).
- StageCard props add `gaps?: SlotRef[]`, `justPlaced?: boolean` → slot classes `gap` and `team-in` with `style={{ '--i': index }}`.
- Overlay while dragging a team row: existing `.team-overlay` with that team's portraits.

- [ ] **Step 1: Write failing tests in `StagesTab.test.tsx`**

```ts
test('pool shows team rows', () => {
  setup(fxPlan({ roster: ['kafka', 'ff'] }))
  expect(within(screen.getByRole('group', { name: 'Team 1' })).getByRole('button', { name: /^kafka-name/ })).toBeInTheDocument()
})
test('tap a team, then tap a stage card, places it', async () => {
  const user = setup(fxPlan({ roster: ['kafka', 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(screen.getByRole('button', { name: 'Select stage 3' }))
  expect(screen.getByRole('button', { name: 'Stage 3 slot 1: kafka-name' })).toBeInTheDocument()
  expect(screen.getByText('Placed Team 1 on Stage 3')).toBeInTheDocument()
})
test('tap a team, then tap a filled slot, places the team instead of removing', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01'] }), { '2': ['c01'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(screen.getByRole('button', { name: 'Stage 2 slot 1: c01-name' }))
  expect(screen.getByRole('button', { name: 'Stage 2 slot 1: kafka-name' })).toBeInTheDocument()
})
test('used-up member leaves an outlined gap and is named', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': [null, 'ff'], '2': [null, 'ff'] }))
  await user.click(screen.getByRole('button', { name: 'Place team 1' }))
  await user.click(screen.getByRole('button', { name: 'Select stage 4' }))
  expect(screen.getByRole('button', { name: 'Stage 4 slot 2, empty' }).closest('.slot')).toHaveClass('gap')
  expect(screen.getByText('Placed Team 1 on Stage 4 · ff-name: No uses left')).toBeInTheDocument()
})
test('without a selected team, clicking a placed character still removes it', async () => {
  const user = setup(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }))
  await user.click(screen.getByRole('button', { name: 'Stage 1 slot 1: kafka-name' }))
  expect(screen.getByRole('button', { name: 'Stage 1 slot 1, empty' })).toBeInTheDocument()
})
```

(Use the existing `setup` helper in that file; adjust its name if it differs.)

- [ ] **Step 2: Run `npx vitest run src/ui/stages/StagesTab.test.tsx`** — Expected: FAIL.
- [ ] **Step 3: Implement Pool rows, StagesTab state/handlers, StageCard classes, CSS (`.team-row`, `.team-row.selected` gold, `.slot.gap` red outline).**
- [ ] **Step 4: Run `npm test`** — Expected: PASS (existing stage-to-stage team grip tests still pass).
- [ ] **Step 5: Commit** — `feat: stages pool shows teams; drag or tap a team onto a stage`.

---

### Task 8: Motion, docs and browser check

**Files:**
- Modify: `src/styles/app.css`, `docs/superpowers/specs/2026-12-16-isee-odyssey-planner-design.md` (§5 Roster and Stages), `CLAUDE.md` (Status line), `docs/superpowers/plans/2026-12-16-team-first-flow.html` (regenerate light HTML copy of this plan, same style as the main plan's HTML)

- [ ] **Step 1: CSS motion** — `.slot.team-in .slot-inner { animation: team-in 180ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 35ms) }` (scale .9→1, opacity 0→1); `.slot.gap { outline: 2px solid var(--red, #d9605a); animation: gap-pulse 1.4s ease-out 1 }`; inside `@media (prefers-reduced-motion: reduce)` set both `animation: none`. Read the `apple-design` skill notes already used in `app.css` and match them.
- [ ] **Step 2: Update the design doc §5 and the CLAUDE.md status** to describe the team-first Roster and Stages tabs.
- [ ] **Step 3: Run `npm run build`** — Expected: tests pass, `tsc -b` clean, Vite build succeeds.
- [ ] **Step 4: Run `npm run lint`** — Expected: no errors.
- [ ] **Step 5: Browser check with the user** — start the dev server via the preview tool (add a `.claude/launch.json` entry `npm run dev` on port 5173 if missing). On PC width and the mobile preset, check: building 6 teams by tap and by drag, friend into a selected team, tap-team-then-stage, drag team onto a stage, a used-up gap with its toast, an old saved plan still loading. Screenshot for the user.
- [ ] **Step 6: Commit** — `docs: team-first flow; motion polish`.
