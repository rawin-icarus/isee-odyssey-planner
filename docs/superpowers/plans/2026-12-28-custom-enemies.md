# Custom enemies Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Custom mode, players choose the enemy of any stage from released endgame enemies, or a "?" they name themselves.

**Architecture:** A custom plan gets an optional `enemies` map (stage id → choice). `withBans`, which already swaps custom bans into the period, also swaps the enemies in, so every page that reads the period works unchanged. One new component (the picker) opens from the enemy picture on a stage card.

**Tech Stack:** React 19, TypeScript, Vitest, existing `useMenu` pop-up. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-custom-enemies-design.md`

## Global Constraints
- No leaked data: only enemies that ran in a season that has started. No preset line-up.
- The real period plan never changes. Old saved plans and links open exactly as before.
- 36 bosses, 43 elites. Typed names: at most 40 characters, plain text. No name = "Unknown enemy".
- Normal stages open the Elite tab; elite and boss stages open the Boss tab. Both tabs work on every stage.
- The 9 Period 1 pictures stay as they are.
- User's limits: run the changed tests once (plus the fail-first run), the full suite once at the end.

## Review Focus
1. Typing a name on a phone: the keyboard scrolls or resizes the page. The picker must stay open (Task 3).
2. Searching "Nikador" while the Elite tab is open: it must still be found (Task 1).
3. A link with broken enemy data: unknown stage, unknown id, wrong types, 5,000-character name, elements that don't exist (Task 2).
4. Picking the stage's own official enemy again: counts as unchanged, not as a custom choice (Task 3).
5. A real (not custom) plan that carries `enemies`, by hand or by link: ignored (Task 2).

---

### Task 1: Enemy list and pictures
**Files:** Create `src/data/enemies.json`, `src/data/enemies.ts`, `src/data/enemies.test.ts`, `public/enemies/*.webp` (70 new, 96×96), `public/enemies/unknown.svg`.

**Produces:**
- `interface ListedEnemy { id: string; kind: 'elite' | 'boss'; name: string; short?: string; also?: string[]; icon: string; weaknesses: Element[]; resistances: Partial<Record<Element, number>> }`
- `enemies: Map<string, ListedEnemy>`, `UNKNOWN_ICON = 'unknown.svg'`
- `findEnemies(kind: 'elite' | 'boss', weak: Element | null, query: string): ListedEnemy[]`: with a query, looks in both kinds; ignores case and accents; matches name, short and also.

- [ ] Failing tests: 36 bosses and 43 elites; ids unique; every icon file exists; every Period 1 enemy is in the list by icon with the same weaknesses and resistances; `findEnemies('elite', null, 'nikador')` and `'the giver'` both give Nikador; `'samvartasthayi'` finds Asat Pramad; `'dark sam'` finds Harbinger; `findEnemies('boss', 'Ice', '')` only gives bosses weak to Ice.
- [ ] Generate the JSON from the sorted list, crop the pictures, write `enemies.ts`, run the test, commit.

### Task 2: Save, share and swap
**Files:** Create `src/plan/enemies.ts`, `src/plan/enemies.test.ts`. Modify `src/plan/bans.ts`, `plan.ts`, `share.ts`, `storage.ts`, `src/ui/usePlanner.ts`.

**Produces:**
- `type CustomEnemy = string | { name: string; weaknesses: Element[] }`, `type CustomEnemies = Record<string, CustomEnemy>`, `ENEMY_NAME_MAX = 40`
- `readEnemies(raw: unknown, stages: Stage[]): CustomEnemies | undefined`, `toEnemy(c: CustomEnemy): Enemy`
- `withBans(period, bans?, enemies?)`: name becomes `'Custom'`; with enemies, `enemyStatsUnconfirmed` is true
- `Plan.enemies?: CustomEnemies`; actions `{ type: 'setEnemy'; stageId; enemy: CustomEnemy | null }` and `{ type: 'resetEnemies' }`; share field `en`

- [ ] Failing tests: swapped only on the chosen stages, base period untouched; set, clear, reset; ignored on a real plan; share round trip for listed and typed; old links have no `enemies`; bad data dropped (Review Focus 3 and 5); custom and real plans saved apart.
- [ ] Implement, run the tests, commit.

### Task 3: Picker and Custom menu
**Files:** Create `src/ui/stages/EnemyPicker.tsx`, `src/ui/stages/EnemyPicker.test.tsx`. Modify `src/ui/stages/StageCard.tsx`, `src/ui/roster/useMenu.ts`, `src/ui/BanEditor.tsx`, `src/ui/Header.tsx`, `src/ui/usePlanner.ts`, `src/styles/app.css`, tests that say "Custom bans".

**Produces:** `EnemyPicker({ stage, own, value, onChange })`: `own` = the period's enemy for that stage, `value` = the custom choice or undefined.

- [ ] Failing tests: no picker in the real period; in Custom, stage 1 opens on Elite and stage 3 on Boss; picking shows the short name and saves; picking the official enemy again clears it; "?" with a typed name and a weakness; stays open on scroll while typing; Reset; "Reset enemies" in the ban pop-up only after a change; Copy from Period 1 keeps enemies; Overview shows the custom enemy.
- [ ] Implement, run the tests, commit.

### Task 4: Patch-day script and docs
**Files:** Create `src/data/seasonEnemies.ts`, `src/data/seasonEnemies.test.ts`, `scripts/check-enemies.ts`. Modify `package.json` (`data:enemies`), `UPDATING.md`, `CLAUDE.md`, the spec's status.

**Produces:** `seasonEnemies(wikitext: string, today: string): string[]` (`today` = `YYYY/MM/DD`): `[]` for a season that has not started or has no start date.

- [ ] Failing tests: future season gives nothing; `;` lists, Pure Fiction's `Name{ text = 20 }` and Apocalyptic Shadow's `enemies_1 = A,B` are read.
- [ ] Implement, run the script once (expect no new enemies), commit.

### Task 5: Final check
- [ ] `npm run lint`, `npm run build` (runs all tests), `npm run test:safari`; then desktop 1440×900 and phone 390×844 in the browser. One review of the whole branch.
