# Stage swap implementation plan

**Goal:** Two stages can trade one character without changing the teams.
**Architecture:** Optional `plan.stageSwaps` holds exceptions keyed by the replaced character. `deriveSlots` applies them over the team lineup; one clean-up runs after every action and on load.
**Spec:** `docs/superpowers/specs/2026-12-20-stage-swap-design.md`
**Execution:** native, on local branch `stage-swap`. Not pushed: the user tries it before deciding.

## Constraints
- `slots` is never edited directly. Dragging in the team list keeps placing the whole team. Plans and links without swaps stay byte-for-byte the same shape.

## Review focus
- Reordering or editing a team after a swap; a character moved into the team they were swapped into (duplicate).
- Damaged swaps in a saved plan or link.
- Temporary preview ids inside swaps when the real character lands.
- Scrolling on a phone with a finger on a portrait; tapping a slot still opens the picker.

## Tasks
- [ ] **1. Rules** · create `src/plan/swaps.ts` (`StageSwap`, `StageSwaps`, `applySwaps(box, swaps)`, `readSwaps(raw)`, `cleanSwaps(plan)`, `renameInSwaps(swaps, from, to)`); modify `src/plan/plan.ts` (actions `swapSlots {from, to}`, `resetStage {stageId}`; `canSwapSlots(plan, from, to, catalog): Result`), `src/plan/aliases.ts`. Tests: `src/plan/swaps.test.ts`.
- [ ] **2. Share link** · `sw` field in `src/plan/share.ts`. Tests: round trip, old link, damaged field.
- [ ] **3. Stages tab** · drag in `StageCard` slots, drop in `StagesTab`, outline, "edited", Reset, hint text, CSS. Tests in `StagesTab.test.tsx`.
- [ ] **4. Overview** · "edited" beside the team name. Test in `OverviewTab.test.tsx`.
- [ ] **5. Check** · `npm run build`, `npm run lint`, browser on PC and phone size, review of the whole branch.
