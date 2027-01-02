# Custom Trial, Fortune and Fairwind Characters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Custom, players choose which characters are Trial, Fortune and Fairwind.

**Architecture:** A custom plan gets optional `specials` lists. `withBans`, which already swaps custom bans and enemies into the period, swaps these in too, so every page follows. The custom period keeps a link to the real one (`base`) for limits and reset.

**Tech Stack:** React 19, TypeScript, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2027-01-02-custom-special-characters-design.md`

## Global Constraints
- Limits are the real period's own list sizes (Period 1: 4 Trial, 10 Fortune, 4 Fairwind).
- Nobody is ever taken out of a team. The real period plan never changes. Old plans and links open as before.
- No presets, examples or suggestions of leaked lists.
- Full-list message: "Trial is full (4/4). Take one out first."
- User's limits: changed tests once (plus the fail-first run), the full suite once at the end.

## Review Focus
1. Reloading a custom plan: own copies and trial light cones of custom Trials must survive (Task 1).
2. A link with broken lists: wrong types, repeats, 50 ids, lists on a real plan (Task 1).
3. "Copy from Period 1" when an owned team member is a custom Trial: stays their own copy (Task 2).
4. Saving a shared custom plan over your own one where only the lists were changed: must ask first (Task 2).
5. An upcoming character picked as Trial: shown once, never marked "Owned" (Task 3).

---

### Task 1: Lists in the plan, period, saves and links
**Files:** Create `src/plan/specials.ts`, `src/plan/specials.test.ts`. Modify `src/data/types.ts`, `src/plan/bans.ts`, `src/plan/plan.ts`, `src/plan/share.ts`, `src/plan/storage.ts`, `src/plan/aliases.ts`, `src/plan/aliases.test.ts`.

**Interfaces (produces):**
- `SPECIAL_KINDS = ['trials', 'fortune', 'fairwind'] as const`, `type SpecialKind`, `type Specials = Partial<Record<SpecialKind, string[]>>`
- `readSpecials(raw: unknown, base: Period): Specials | undefined`: strings only, repeats dropped, cut to the base list's length; a list with the same characters as the base is left out; undefined when none are left
- `Period.base?: Period` (only set by `withBans`), `withBans(period, bans?, enemies?, specials?)`
- `Plan.specials?: Specials`; `trialsOf(plan: Plan, period: Period): string[]` in `plan.ts`, right for both the real and the custom period
- Action `{ type: 'setSpecials'; kind: SpecialKind; ids: string[] | null }` (null = reset)
- `Compact.sp?: Specials`

- [ ] Write failing tests: `withBans` swaps only the given lists, sets `base`, leaves the period alone · `readSpecials` junk, repeats, limits, same-as-base, empty list kept · `setSpecials` ignored on a real plan, set, reset · each row of the spec's table "Characters already in a team" · reload through `savePlan`/`loadCustomPlan` keeps `ownTrials` and the light cone of a custom Trial · share round trip, no `sp` without lists, junk `sp` · `loadPlan` never reads them
- [ ] Write failing alias tests: a temporary id in a list becomes the real one, without repeats; a trial version in a team is not added to the owned list
- [ ] Run `npx vitest run src/plan/specials.test.ts src/plan/aliases.test.ts`: FAIL
- [ ] Implement. `withCopies` uses `trialsOf` instead of `period.trials`. An owned, released roster member who becomes a Trial is added to `ownTrials`
- [ ] Run `npx vitest run src/plan`: PASS. Commit

### Task 2: Planner state
**Files:** Modify `src/ui/usePlanner.ts`, `src/ui/usePlanner.test.tsx`.

**Interfaces:** Consumes Task 1. `copyFromBase` replaces the plan, then sends one `setSpecials` per changed list. `saveReplaces` is also true when only `specials` were changed.

- [ ] Write failing tests: the period follows the lists · copy keeps the lists, and an owned team member who is a custom Trial is in `ownTrials` · `saveReplaces` with only lists changed
- [ ] Run `npx vitest run src/ui/usePlanner.test.tsx`: FAIL. Implement. Run again: PASS. Commit

### Task 3: The window and its two buttons
**Files:** Create `src/ui/SpecialsDialog.tsx`, `src/ui/SpecialsDialog.test.tsx`. Modify `src/ui/App.tsx`, `src/ui/Header.tsx`, `src/ui/BanEditor.tsx`, `src/ui/RosterTab.tsx`, `src/styles/app.css`.

**Interfaces (produces):** `SpecialsDialog({ period, catalog, ownedIds, dispatch, onClose })`; `onSpecials?: () => void` on `TabProps`, `Header` and `BanEditor`, given only in Custom.

Copy: title "Trial, Fortune and Fairwind"; tabs "Trial 4/4", "Fortune 10/10", "Fairwind 4/4"; lines "Everyone can use these, even without owning them. They ignore bans." / "These are buffed in this mode." / "These ignore bans."; buttons "Reset to Period 1" and "Done". In the pop-up: "Change Trial, Fortune and Fairwind". On Roster: "Change".

- [ ] Write failing tests: no buttons in the real period · both buttons open it, and closing returns focus · tap removes then adds, counts follow, saved · full list says the message and changes nothing · own characters first, and tiles keep their place while tapping · Reset only when changed, only the open tab · one Trailblazer card per path, in the player's gender · an upcoming Trial shows once on Roster without "Owned" · a shared custom plan can be changed without saving
- [ ] Run `npx vitest run src/ui/SpecialsDialog.test.tsx`: FAIL. Implement. Run it with BanEditor, RosterTab and App tests: PASS. Commit

### Task 4: News, docs and the full check
**Files:** Modify `src/ui/WhatsNew.tsx`, `src/ui/WhatsNew.test.tsx`, `README.md`, `CLAUDE.md`, `UPDATING.md` (limits follow the period file), the spec's status line.

- [ ] News: new id `2027-01-02`, one line on this, keep the beta enemies line
- [ ] Run `npm run lint`, `npm run build`, `npm run test:safari`
- [ ] Look at Roster, Stages, Overview, its image, a shared link and My characters at 1440x900 and 390x844. Commit, one review of the branch, then screenshots to the user. Not live before their yes
