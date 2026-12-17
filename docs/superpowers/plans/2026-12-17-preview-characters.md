# Preview Characters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ellen and Astra Yao are available to everyone before HSR 4.8 with a "4.8" chip, and become normal characters after the patch without breaking old plans or links.

**Architecture:** Characters with a `preview` field are added to the owned set at runtime (never stored). A temporary-ID map, `ALIASES`, swaps `pre-*` IDs for the real ones when a plan loads, and adds swapped team members to that plan's owned list. The UI reads `char.preview` for the chip and the initials fallback.

**Tech Stack:** Vite + React + TS, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-17-preview-characters-design.md`

## Global Constraints
- Temporary IDs: `pre-ellen` (Ellen, 5★, Ice, Destruction) and `pre-astra` (Astra Yao, 5★, Quantum, Harmony), with `preview: "4.8"` and `icon: ""`.
- Chip text = the `preview` value; chip style = option A (dark fill, gold outline, gold-strong text, top-left like T).
- Label suffix: `Coming in 4.8 (preview)`. Legend line: `Coming in 4.8 (preview)`.
- Preview IDs are never written to localStorage `iop.owned.v1` or into a share link's `o`.
- The friend pick is never added to owned during the alias swap.

## Review Focus
- A user with an empty box still sees the "No characters yet" hint (preview characters mustn't hide it) → test in Task 3.
- After the swap, a plan holding both `pre-ellen` and the real ID keeps only one copy → test in Task 2.
- A friend-pick preview character shows F, not the chip, and its label still says preview → test in Task 4.
- HoYoLAB import "Replace" doesn't remove preview characters from view (they're runtime-only) → covered by design; check manually in Task 6.
- A share link opened with no sharer box still gets the preview characters → test in Task 3 (`withPreview` applies to whichever box is used).

---

### Task 1: Data and preview helpers

**Files:** Modify `src/data/types.ts`, `src/data/characters.manual.json`. Create `src/data/preview.ts`, `src/data/preview.test.ts`.

**Interfaces — produces:**
- `Character.preview?: string`
- `withPreview(ids: Set<string>, catalog: Catalog): Set<string>` (new set: ids + every catalog id with `preview`)
- `initials(name: string): string` (first letter of the first two words, upper case; one word → one letter)

- [ ] Write tests: `withPreview(new Set(['a']), cat)` includes `'a'` and the preview ids, and doesn't mutate the input. `initials('Astra Yao') === 'AY'`, `initials('Ellen') === 'E'`. The real catalog has `pre-ellen` and `pre-astra` with `preview === '4.8'`.
- [ ] Run `npx vitest run src/data/preview.test.ts` → FAIL.
- [ ] Add the field, the two manual entries (names `Ellen` and `Astra Yao`) and the helpers.
- [ ] Run the tests → PASS. Commit.

### Task 2: Temporary-ID swap

**Files:** Create `src/plan/aliases.ts`, `src/plan/aliases.test.ts`.

**Interfaces — produces:**
- `ALIASES: Record<string, string>` (ships as `{}`)
- `migrateAliases(plan: Plan, owned: OwnedMap | null, aliases?: Record<string,string>): { plan: Plan; owned: OwnedMap | null; changed: boolean }`

Rules: swap ids in `teams`, `roster`, `friend`, `ownTrials`, `slots`, and owned keys (keeping the Eidolon). If the real id is already in teams, the aliased spot becomes `null`. Then every swapped id that sits in a team and isn't `friend` is added to owned (`null` Eidolon) if missing; `owned` null becomes `{}` first only when something is added. `changed` is false (and the inputs are returned as-is) when no alias matched.

- [ ] Tests with `aliases = { 'pre-x': 'x1' }`: swap in team + roster + slots; the owned key is renamed with its Eidolon kept; a team member is added to owned as null; the friend is swapped but not added; a duplicate becomes null; empty aliases → `changed: false` and the same objects.
- [ ] Run → FAIL. Implement. Run → PASS. Commit.

### Task 3: Wire into the planner

**Files:** Modify `src/ui/usePlanner.ts`, `src/ui/RosterTab.tsx`. Tests: `src/ui/App.test.tsx` or `RosterTab.test.tsx`.

**Interfaces — consumes:** `withPreview`, `migrateAliases`.

- `owned$ = withPreview(ownedSet(box), catalog)`.
- Own plan: on first load and in `setPeriodId`, run `migrateAliases(loadPlan(p), owned)`. If `changed`, `savePlan` and `saveOwned` and update state.
- Share link: run `migrateAliases(shared, theirBox ?? null)` on first load. Keep the result in memory only. Only use the migrated box when the link had a box.
- RosterTab hint: `Object.keys(owned).length === 0` instead of `ownedIds.size === 0`.
- [ ] Tests: with an empty box, a preview character shows in "Your characters" and can join a team (no "Not owned" refusal), and the "No characters yet" hint still shows. A preview character in a team raises no `notOwned` problem.
- [ ] Run → FAIL. Implement. Run → PASS. Commit.

### Task 4: Portrait chip, initials, legend

**Files:** Modify `src/ui/Portrait.tsx`, `src/styles/app.css`, `src/ui/RosterTab.tsx` (legend). Test: `src/ui/Portrait.test.tsx`, fixture `src/test/fixtures` (add one preview char).

- The chip `<span className="b b-pre">{char.preview}</span>` shows when `char?.preview && !trial && !friend`. The label gets `Coming in ${preview} (preview)`.
- With an empty `icon`: `<span className="ini">{initials(name)}</span>` instead of the `img`.
- Legend: `<li><span className="mk mk-pre">4.8</span>Coming in 4.8 (preview)</li>`, only when some catalog character has `preview` (use the first preview value).
- [ ] Tests: the chip text is `4.8` and the label contains `Coming in 4.8 (preview)`. With `friend`: F shows, no chip, and the label still contains "preview". An empty icon renders the initials with no img.
- [ ] Run → FAIL. Implement + CSS. Run → PASS. Commit.

### Task 5: My Characters

**Files:** Modify `src/ui/MyCharacters.tsx`. Test: `src/ui/MyCharacters.test.tsx`.

- Preview tiles: class `owned`, the chip shows (via Portrait), and a click calls `toast(\`Everyone can plan with ${name} until ${preview} is out\`)` without calling `setOwned`. The `count` ignores them.
- [ ] Tests: clicking a preview tile doesn't call `setOwned` and shows the toast text.
- [ ] Run → FAIL. Implement. Run → PASS. Commit.

### Task 6: Verify, docs, ship

- [ ] `npm test` and `npm run build` pass.
- [ ] Browser check (dev server): Ellen and Astra Yao show on the roster with the 4.8 chip and initials, drag into a team, set as friend, and the legend shows the line. A share link of that plan opens with them in place.
- [ ] `UPDATING.md`: a new "Preview characters" section (how to add one, and the patch-day steps: delete the manual entries, run `npm run data:characters`, fill `ALIASES`, test). `CLAUDE.md` status line.
- [ ] Commit and push to `main` (auto-deploys).
