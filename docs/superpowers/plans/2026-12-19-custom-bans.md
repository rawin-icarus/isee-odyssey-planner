# Custom Bans Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Custom bans" mode where players change the element and path bans on a separate copy of their plan.

**Architecture:** A plan may carry `bans`; that alone makes it a custom plan. `withBans` turns the real period into one with those bans, and everything that already reads `period` keeps working. `usePlanner` works out the period from the plan on screen.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, lz-string. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-custom-bans-design.md`

## Global Constraints
- `periodId` stays the real period's id. Custom storage key: `iop.plan.v1.<periodId>.custom`.
- Copy, exact: "Custom bans", "CUSTOM", "Edit", "Done", "Reset to Period 1 bans", "Copy from Period 1" (using the real period's name), "Trial and Fairwind characters ignore bans, so some characters may still be usable."
- The real plan is never written while in Custom bans. The site opens on the real period unless the link is a custom one.
- Minimal style with gold accents; no scrolling box inside the page.

## Review Focus
1. Opening Custom bans without changing anything must not freeze an old copy: nothing is saved until the first change (Task 2).
2. Saving a shared custom plan must ask before replacing a *custom* plan, not because the real plan has teams (Task 2).
3. Removing every ban is still Custom bans, after a reload and in a link (Task 1).
4. Junk or repeated ban names in a link are dropped (Task 1).
5. Changing bans must not close the pop-up, even when the page changes height (Task 3).

---

### Task 1: Bans in the plan, storage and share links

**Files:** Create `src/plan/bans.ts`, `src/plan/bans.test.ts`. Modify `src/data/types.ts`, `src/plan/plan.ts`, `src/plan/storage.ts`, `src/plan/share.ts` and the tests next to them.

**Interfaces (produces):**
- `Period.status: 'preview' | 'live' | 'custom'`; `Plan.bans?: Bans`
- `interface Bans { elements: Element[]; paths: Path[] }`
- `readBans(raw: unknown): Bans | undefined` (undefined when not an object; unknown names and repeats dropped; game order)
- `bansOf(period: Period): Bans`
- `withBans(period: Period, bans?: Bans): Period` (same object without bans; else name "Custom bans", status "custom", bans swapped)
- `PlanAction` `{ type: 'setBans'; bans: Bans }` (ignored on a real plan)
- `loadCustomPlan(period: Period): Plan | null`; `savePlan` picks the key from `plan.bans`; `loadPlan` never returns bans
- Share field `b?: { e: string[]; p: string[] }`

- [ ] Write failing tests: a Fire ban blocks a Fire character while a Fire trial or Fairwind one stays eligible; `withBans` leaves the original period unchanged; `setBans` keeps teams and is ignored on a real plan; `normalizePlan` keeps empty bans and drops junk; custom and real plans save under separate keys; links round-trip custom and empty bans; a link without `b` has no bans.
- [ ] Run `npx vitest run src/plan`: the new tests fail.
- [ ] Implement.
- [ ] Run again: pass. Commit.

### Task 2: Switching modes in usePlanner

**Files:** Modify `src/ui/usePlanner.ts`, `src/ui/usePlanner.test.tsx`, `src/ui/App.tsx`.

**Interfaces (produces), on `Planner`:**
- `period` (with custom bans applied), `basePeriod` (the real one)
- `setPeriodId(id)` also accepts `CUSTOM_ID = 'custom'` (exported from `src/plan/bans.ts`)
- `copyFromBase(): void` (real plan's contents, current custom bans)
- `saveReplaces: boolean` (saving the shared plan would replace a plan with a roster)

- [ ] Write failing tests: first open copies the real plan and bans and saves nothing; edits save only to the custom key; switching back shows the real plan unchanged; reopening restores the custom plan; a later real edit appears in a never-edited custom copy; `copyFromBase` keeps custom bans; a shared custom link opens in Custom bans, saves to the custom key, and leaving it returns to the real plan; `saveReplaces` looks at the matching plan; preview ids are migrated in custom plans.
- [ ] Run `npx vitest run src/ui/usePlanner.test.tsx`: the new tests fail.
- [ ] Implement. App passes `saveReplaces` to `SharedBanner`.
- [ ] Run again: pass. Commit.

### Task 3: Header, pop-up and Overview

**Files:** Create `src/ui/BanEditor.tsx`, `src/ui/BanEditor.test.tsx`. Modify `src/ui/Header.tsx`, `src/ui/OverviewTab.tsx`, `src/styles/app.css`, `README.md` (only if it lists features), `UPDATING.md` (only if the status values are listed).

**Interfaces (consumes):** Tasks 1 and 2. **Produces:** `BanEditor({ bans, base, onChange, onCopy? })`, the Edit button plus its pop-up; `onCopy` is left out while viewing a shared plan.

- The pop-up is positioned inside the header, so page scrolling does not close it. Full header width at 900px and below.
- Toggle buttons use `aria-pressed` (true = banned). "Copy from Period 1" asks through `window.confirm`.
- The header and Overview show "none" when nothing is banned. The image file name is `isee-odyssey-p1-custom.png`.

- [ ] Write failing tests: no Edit button in the real period; choosing Custom bans shows CUSTOM and Edit; toggling Fire adds its badge and keeps the pop-up open; the reminder is shown; Reset restores the period's bans and keeps teams; Copy asks first; Esc, Done and an outside click close; Finality is not listed; the Overview title and bans are custom.
- [ ] Run `npx vitest run src/ui`: the new tests fail.
- [ ] Implement.
- [ ] Run `npm run build` and `npm run lint`: both pass.
- [ ] Check in the browser at desktop and phone width: switch modes, ban, reload, share link, Overview. Commit.
