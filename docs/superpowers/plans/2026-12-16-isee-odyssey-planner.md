# Isee's Odyssey Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free static website where HSR players plan an Isee's Odyssey Difficulty 4 run: pick 24 characters, assign teams to the 12 stages along the route, then share the plan as a link or a PNG. The period rules are enforced live.

**Architecture:** A Vite + React + TypeScript single-page app with no backend. The game rules are pure functions in `src/rules/`, driven entirely by JSON data (`src/data/characters.json`, `src/data/periods/*.json`), so a rule change on release day is a data edit. Plan state is a single reducer saved to localStorage. Share links compress the plan into the URL hash.

**Tech Stack:** Node 26, Vite, React 19, TypeScript (strict), @dnd-kit/core, lz-string, html-to-image, Vitest + jsdom + @testing-library/react + @testing-library/user-event, tsx (data script). Plain CSS with custom properties.

**Spec:** `docs/superpowers/specs/2026-12-16-isee-odyssey-planner-design.md`. Read §2 (rules), §5 (screens), §6 (data) and §7 (state) before any task.

## Global Constraints

- English only. Dark theme. Style: **clean minimal base + HSR gold accents**. Use the `.min` look from `design/style-options.html` (neutral grey, thin borders, no ornaments). Gold is only for the active tab, section headings, the route map and the Fortune/Fairwind glow. No serif titles, slanted tabs or diamond dividers.
- No backend, no accounts, no analytics, no ads. At runtime the app makes **no network requests**: icons are served from `public/`.
- Rules live in data. Bans, trials, Fortune, Fairwind, roster size, max uses, stage layout and the three rule flags (`trialsCountTowardRoster`, `friendCountsTowardRoster`, `friendObeysRules`) come from the period file. Never hard-code period values in code.
- Only Difficulty 4 ships enabled: `roster: 24`, `maxUses: 2`, 12 played stages, 4 slots each, fork at 7 (7A / 7B).
- **Flag, never delete.** A saved or shared plan that breaks the current rules still loads, and its problems are shown. Only an explicit user action removes anything.
- Share links include period id, roster, friend, slots, route and notes (each note ≤ 60 characters). They **never** include the owned set.
- HoYoLAB import is parsed in the browser only. Only `{ [characterId]: eidolon }` is stored. The raw JSON is never stored or sent anywhere.
- Footer copy, exactly: `Unofficial fan tool. Not affiliated with HoYoverse. Game assets © HoYoverse.` Also a "Made by ihsr" link, a link to the source announcement (https://www.hoyolab.com/article/47788144) and a link to the GitHub repo.
- PC first. Every screen must stay usable at 360 px wide.
- Character IDs are strings everywhere (`"1310"`). HoYoLAB's numeric IDs are converted with `String(id)`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Plan made before a data change** (a character is now banned, or an ID no longer exists in `characters.json`), opened from localStorage or a share link → it loads, affected portraits show a warning with the reason, and nothing is removed. *Tests: Task 6 `keeps banned and unknown`, Task 14 `shared plan with banned char`.*
2. **Corrupt localStorage or a mangled share hash** (hand-edited, truncated by a chat app) → the app opens normally with the user's own plan (or an empty plan) and a one-line message. It never shows a white screen. *Tests: Task 7 `corrupt storage`, Task 8 `garbage hash`, Task 14 `broken link message`.*
3. **Wrong HoYoLAB paste** (the `index` request instead of `avatar/info`, text cut off mid-JSON, an HTML error page, or `retcode: -100` when logged out) → a specific error message, and the owned set is unchanged. *Tests: Task 9 error cases, Task 11 `bad paste keeps owned`.*
4. **Switching the fork route after both 7A and 7B have teams** → uses are recounted from the chosen route only. Anyone now over 2 uses is flagged, but nothing is blocked or cleared. *Tests: Task 5 `route switch recounts`, Task 6 `overUse after route switch`.*
5. **Removing a roster member who is already placed in stages, or changing the friend pick** → their slots stay filled and are flagged "Not in your roster" until the user clears them. *Tests: Task 7 `remove keeps slots`, Task 6 `notInRoster`.*

---

## File Structure

```
package.json, vite.config.ts, tsconfig*.json, index.html, .gitignore
scripts/build-characters.ts            fetch StarRailRes → characters.json + icons
public/icons/characters/<id>.png       copied by the script
public/icons/elements/<Element>.png    copied by the script
public/icons/paths/<Path>.png          copied by the script
public/enemies/                        user-supplied enemy PNGs (empty + .gitkeep)
src/
  config.ts                            REPO_URL, CHANNEL_URL, SOURCE_URL
  main.tsx
  data/
    types.ts                           Element, Path, Character, Stage, Period
    characters.json                    generated (committed)
    characters.manual.json             hand-added/overrides
    catalog.ts (+ .test.ts)            mapCharacter, mergeCatalog, catalog
    periods/p1.json
    periods.ts (+ .test.ts)            periods, pickDefaultPeriod
  rules/
    result.ts                          Result type
    eligibility.ts (+ .test.ts)
    roster.ts (+ .test.ts)
    stages.ts (+ .test.ts)
    problems.ts (+ .test.ts)
  plan/
    plan.ts (+ .test.ts)               Plan type, emptyPlan, planReducer
    storage.ts (+ .test.ts)            localStorage load/save
    share.ts (+ .test.ts)              encodePlan, decodePlan
  import/
    hoyolab.ts (+ .test.ts)            parseHoyolab, diffOwned
    __fixtures__/avatar-info.sample.json
  test/fixtures.ts                     tiny fake catalog + period for rule tests
  ui/
    usePlanner.ts                      app state hook
    App.tsx (+ .test.tsx), Header.tsx, Footer.tsx, Portrait.tsx (+ .test.tsx), Toast.tsx
    MyCharacters.tsx (+ .test.tsx), ImportBox.tsx
    RosterTab.tsx (+ .test.tsx)
    stages/StagesTab.tsx (+ .test.tsx), Pool.tsx, RouteMap.tsx, StageCard.tsx, StatusStrip.tsx
    OverviewTab.tsx (+ .test.tsx), SharedBanner.tsx
  styles/tokens.css, app.css
README.md, UPDATING.md
```

Rule tests use `src/test/fixtures.ts` (a fake catalog and period), **not** the real data, so they don't break when a period changes. Only `periods.test.ts` checks the real `p1.json`.

---

### Task 1: Project scaffold, style tokens, git

**Files:**
- Create: everything from `npm create vite@latest` (react-ts), `src/styles/tokens.css`, `src/styles/app.css`, `src/config.ts`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `.gitignore`, `public/enemies/.gitkeep`
- Modify: `vite.config.ts` (Vitest: `environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`, `globals: true`)

**Interfaces:**
- Produces: `npm test` (= `vitest run`), `npm run dev`, `npm run build`. CSS tokens: `--bg #111214`, `--panel #18191c`, `--panel-2 #1f2024`, `--line #26272c`, `--text #e6e7ea`, `--mute #8b8d96`, `--faint #6c6e77`, `--gold #d9b66e`, `--gold-strong #ecd08e`, `--fortune #f0c75e`, `--fairwind #5fd3c2`, `--elite #9b8cf5`, `--boss #e06a78`, `--danger #e88b97`, `--ok #7fd3a0`, `--radius 10px`. `src/config.ts` exports `REPO_URL` (empty string until the deploy step), `CHANNEL_URL = 'https://www.youtube.com/@ihsr-q5r'` (confirmed by the user), `SOURCE_URL = 'https://www.hoyolab.com/article/47788144'`.

- [ ] **Step 1:** The project folder isn't empty, so scaffold elsewhere and copy in. Run `npm create vite@latest vite-tmp -- --template react-ts` in the scratchpad, then copy its files into the repo root. Don't overwrite `CLAUDE.md`, `design/` or `docs/`. Delete the demo `App.css`, the assets and the counter code.
- [ ] **Step 2:** `npm i @dnd-kit/core @dnd-kit/utilities lz-string html-to-image` and `npm i -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event tsx`. Create `src/test/setup.ts` importing `@testing-library/jest-dom/vitest`.
- [ ] **Step 3: Write the failing test** `src/ui/App.test.tsx`:
```tsx
test('renders the app title', () => {
  render(<App />);
  expect(screen.getByText("Isee's Odyssey Planner")).toBeInTheDocument();
});
```
- [ ] **Step 4:** Run `npx vitest run src/ui/App.test.tsx`. Expected: FAIL (App not found).
- [ ] **Step 5:** Write a minimal `App.tsx` rendering the title. Write `tokens.css` and `app.css` (body background `--bg`, system font stack `"Segoe UI", Inter, system-ui, sans-serif`, 14 px). Import both CSS files in `main.tsx`.
- [ ] **Step 6:** Run `npm test` and `npm run build`. Expected: PASS, build succeeds.
- [ ] **Step 7:** `git init`, set `.gitignore` to `node_modules`, `dist` and `*.local`, then commit `chore: scaffold Vite React TS app with style tokens`.

---

### Task 2: Character catalog and the data script

**Files:**
- Create: `src/data/types.ts`, `src/data/catalog.ts`, `src/data/catalog.test.ts`, `src/data/characters.manual.json` (`[]`), `scripts/build-characters.ts`
- Generate: `src/data/characters.json`, `public/icons/**`
- Modify: `package.json` (script `"data:characters": "tsx scripts/build-characters.ts"`)

**Interfaces:**
- Produces (`types.ts`):
```ts
export type Element = 'Physical'|'Fire'|'Ice'|'Lightning'|'Wind'|'Quantum'|'Imaginary';
export type Path = 'Destruction'|'The Hunt'|'Erudition'|'Harmony'|'Nihility'|'Preservation'|'Abundance'|'Remembrance'|'Elation';
export interface Character { id: string; name: string; rarity: 4|5; element: Element; path: Path; icon: string } // icon = `/icons/characters/${id}.png`
export type StageType = 'normal'|'elite'|'boss';
export interface Enemy { name: string; icon?: string; weaknesses?: Element[] }       // icon = filename in /enemies/
export interface Stage { id: string; type: StageType; slots: number; routeGroup?: string; enemy?: Enemy }
export interface DifficultyLayout { roster: number; maxUses: number; stages: Stage[] }
export interface PeriodRules { trialsCountTowardRoster: boolean; friendCountsTowardRoster: boolean; friendObeysRules: boolean }
export interface Period { id: string; name: string; status: 'preview'|'live'; start: string|null; end: string|null;
  bannedElements: Element[]; bannedPaths: Path[]; trials: string[]; fortune: string[]; fairwind: string[];
  rules: PeriodRules; difficulties: Record<string, DifficultyLayout> }
export type Catalog = Map<string, Character>;
```
- Produces (`catalog.ts`): `mapCharacter(raw: RawSrrCharacter): Character`, `mergeCatalog(generated: Character[], manual: Character[]): Character[]` (manual wins by id, new ids appended, result sorted by name), `catalog: Catalog`, `allCharacters: Character[]`.

- [ ] **Step 1: Write the failing tests** `catalog.test.ts`:
```ts
test('maps internal path and element names', () => {
  const c = mapCharacter({ id: '1310', name: 'Firefly', rarity: 5, path: 'Warrior', element: 'Fire', icon: 'icon/character/1310.png' });
  expect(c).toEqual({ id: '1310', name: 'Firefly', rarity: 5, path: 'Destruction', element: 'Fire', icon: '/icons/characters/1310.png' });
});
test.each([['Rogue','The Hunt'],['Mage','Erudition'],['Shaman','Harmony'],['Warlock','Nihility'],['Knight','Preservation'],['Priest','Abundance'],['Memory','Remembrance'],['Elation','Elation']])
  ('path %s → %s', (raw, path) => expect(mapCharacter({ ...base, path: raw }).path).toBe(path));
test('Thunder element becomes Lightning', () => expect(mapCharacter({ ...base, element: 'Thunder' }).element).toBe('Lightning'));
test('Trailblazer nickname gets path suffix', () =>
  expect(mapCharacter({ ...base, id: '8001', name: '{NICKNAME}', path: 'Warrior' }).name).toBe('Trailblazer (Destruction)'));
test('manual entries override and extend', () => {
  const out = mergeCatalog([firefly], [{ ...firefly, name: 'Firefly X' }, newChar]);
  expect(out.map(c => c.name)).toEqual(['Firefly X', newChar.name].sort());
});
```
- [ ] **Step 2:** Run `npx vitest run src/data/catalog.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `mapCharacter` and `mergeCatalog`. An unknown raw path or element throws `Error('Unknown path: X')`, so the script fails loudly. `catalog.ts` imports both JSON files and builds `catalog`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Write `scripts/build-characters.ts`:
  - Fetch `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en/characters.json` (an object keyed by id) and map every entry.
  - Write `src/data/characters.json`, sorted by id and pretty-printed.
  - Download each `icon` to `public/icons/characters/<id>.png`, skipping files that already exist, 8 at a time.
  - Download the 7 element icons (`icon/element/<SrrName>.png`, saved as `<Element>.png`) and the 9 path icons (`icon/path/<SrrName>.png`, saved as `<Path>.png`).
  - Print `N characters, M new icons`.
- [ ] **Step 6:** Run `npm run data:characters`. Expected: it prints more than 70 characters, `public/icons/characters/1310.png` exists, and `characters.json` has `"path": "Destruction"` for 1310.
- [ ] **Step 7:** Commit `feat: character catalog and StarRailRes data script` (include the JSON and icons).

---

### Task 3: Period 1 data and period selection

**Files:**
- Create: `src/data/periods/p1.json`, `src/data/periods.ts`, `src/data/periods.test.ts`

**Interfaces:**
- Consumes: `Period`, `catalog` (Task 2).
- Produces: `periods: Period[]` (loaded with `import.meta.glob('./periods/*.json', { eager: true })`), `pickDefaultPeriod(list: Period[], today: string /* YYYY-MM-DD */): Period`.

`p1.json` values, from spec §6. Look up each name in `characters.json` to get its id. If a name is missing (newer than StarRailRes), add it to `characters.manual.json` with its element and path, and save its icon to `public/icons/characters/<id>.png`.
- `id: "p1"`, `name: "Period 1"`, `status: "preview"`, `start: null`, `end: null`
- `bannedElements: ["Imaginary"]`, `bannedPaths: ["The Hunt"]`
- `trials`: Phainon, Saber, Lingsha, Robin
- `fortune`: Himeko • Nova, Castorice, The Herta, Lingsha, Yunli, Jingliu, Jing Yuan, Bronya, Bailu, Hanya
- `fairwind`: Silver Wolf LV.999, Ashveil, Boothill, Rappa
- `rules`: all three `true`
- `difficulties["4"]`: `roster: 24`, `maxUses: 2`, stages in this order, each `slots: 4`:
  `1 normal` · `2 normal` · `3 elite Argenti` · `4 normal` · `5 elite Memory Zone Meme` · `6 normal` · `7A elite SAM routeGroup "7"` · `7B elite Yabuli routeGroup "7"` · `8 elite Cocolia` · `9 elite Ichor Memosprite` · `10 boss Pom-Pom` · `11 boss Abundant Ebon Deer` · `12 boss Dark SAM`. Normal stages have no `enemy`. No `icon` and no `weaknesses` anywhere (never guess them).

`pickDefaultPeriod` order: (1) a period with `start ≤ today ≤ end`; (2) otherwise the dated period with the earliest `start > today`; (3) otherwise the last period in the list whose dates are `null` (a preview); (4) otherwise the last period in the list.

- [ ] **Step 1: Write the failing tests:**
```ts
test('every character id in p1 exists in the catalog', () => {
  const p = periods.find(p => p.id === 'p1')!;
  for (const id of [...p.trials, ...p.fortune, ...p.fairwind]) expect(catalog.has(id), id).toBe(true);
});
test('p1 D4 layout: 13 stages, 12 played on either route, 4 slots each', () => {
  const d = periods.find(p => p.id === 'p1')!.difficulties['4'];
  expect(d.stages).toHaveLength(13);
  expect(d.stages.filter(s => !s.routeGroup)).toHaveLength(11);
  expect(d.stages.every(s => s.slots === 4)).toBe(true);
  expect(d.stages.filter(s => s.type === 'boss').map(s => s.id)).toEqual(['10','11','12']);
});
test('picks the period covering today', ...);          // dated a(2027-02-01..03-15), b(03-16..04-30), today 2027-03-20 → b
test('picks the next upcoming when none covers today', ...); // today 2027-01-01 → a
test('falls back to the undated preview', ...);        // only p1 (nulls) + a past dated period, today 2028-01-01 → p1
```
- [ ] **Step 2:** Run `npx vitest run src/data/periods.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write `p1.json` and `periods.ts`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: period 1 data and default period selection`.

---

### Task 4: Rules: eligibility and roster

**Files:**
- Create: `src/rules/result.ts`, `src/rules/eligibility.ts`, `src/rules/roster.ts`, `src/test/fixtures.ts`, `src/rules/eligibility.test.ts`, `src/rules/roster.test.ts`

**Interfaces:**
- Produces:
```ts
export type Result = { ok: true } | { ok: false; reason: string };              // result.ts
layoutOf(plan: Plan, period: Period): DifficultyLayout                        // roster.ts; period.difficulties[plan.difficulty]
eligibility(charId: string, period: Period, catalog: Catalog): Result
rosterPool(owned: Set<string>, period: Period): string[]                      // owned ∪ trials, no duplicates
rosterMembers(plan: Plan): string[]                                           // plan.roster + friend (if set)
rosterCount(plan: Plan, period: Period): number
canAddToRoster(plan: Plan, period: Period, charId: string, owned: Set<string>, catalog: Catalog): Result
canSetFriend(plan: Plan, period: Period, charId: string, catalog: Catalog): Result
```
- `Plan` is defined in Task 7. This task depends only on its fields `roster: string[]`, `friend: string | null` and `difficulty: string`. Define `Plan` in `src/plan/plan.ts` now (type only) so the imports are stable.
- Exact reason strings: `"Imaginary is banned"` / `"The Hunt is banned"` (built as `` `${element} is banned` `` / `` `${path} is banned` ``; element is checked first), `"Unknown character"`, `"Not owned"`, `"Roster full (24/24)"` (built from the layout's `roster`), `"Already your friend pick"`, `"Already in your roster"`.
- Rules: trials and Fairwind are always eligible. `rosterCount` = `roster.length` − (trials in the roster if `!trialsCountTowardRoster`) + (1 if a friend is set and `friendCountsTowardRoster`). `canSetFriend` checks eligibility only when `friendObeysRules`, and checks that the roster isn't full only when `friendCountsTowardRoster` and no friend is set yet.

`fixtures.ts` provides `fx.catalog` and `fx.period`:
- Characters: `kafka` (Lightning, Nihility), `danheng` (Imaginary, Destruction), `topaz` (Fire, The Hunt), `sw999` (Imaginary, Elation, Fairwind), `robin` (Physical, Harmony, trial), `ff` (Fire, Destruction, Fortune).
- 30 filler characters `c01`–`c30` (Ice, Harmony).
- Period: bans Imaginary and The Hunt, D4 with `roster: 24`, `maxUses: 2`, stages `1`–`6`, `7A`/`7B` (routeGroup `7`), `8`–`12`, each with 4 slots. All rule flags `true`.

- [ ] **Step 1: Write the failing tests:**
```ts
test('banned element', () => expect(eligibility('danheng', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'Imaginary is banned' }));
test('banned path', () => expect(eligibility('topaz', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'The Hunt is banned' }));
test('fairwind ignores ban', () => expect(eligibility('sw999', fx.period, fx.catalog).ok).toBe(true));
test('unknown id', () => expect(eligibility('nope', fx.period, fx.catalog)).toEqual({ ok: false, reason: 'Unknown character' }));
test('owned trial counts once in pool', () => expect(rosterPool(new Set(['robin','kafka']), fx.period).filter(id => id === 'robin')).toHaveLength(1));
test('25th pick rejected', () => {
  const plan = { ...emptyPlanFixture, roster: fxIds(24) };
  expect(canAddToRoster(plan, fx.period, 'kafka', owned, fx.catalog)).toEqual({ ok: false, reason: 'Roster full (24/24)' });
});
test('friend counts toward roster', () => expect(rosterCount({ ...emptyPlanFixture, roster: fxIds(23), friend: 'kafka' }, fx.period)).toBe(24));
test('banned friend rejected, fairwind friend ok', () => {
  expect(canSetFriend(emptyPlanFixture, fx.period, 'topaz', fx.catalog)).toEqual({ ok: false, reason: 'The Hunt is banned' });
  expect(canSetFriend(emptyPlanFixture, fx.period, 'sw999', fx.catalog).ok).toBe(true);
});
test('unowned non-trial rejected', () => expect(canAddToRoster(emptyPlanFixture, fx.period, 'ff', new Set(), fx.catalog)).toEqual({ ok: false, reason: 'Not owned' }));
test('friend already in roster rejected', ...);  // roster ['kafka'], canSetFriend kafka → 'Already in your roster'
```
- [ ] **Step 2:** Run `npx vitest run src/rules`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions above.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: eligibility and roster rules`.

---

### Task 5: Rules: route, uses, placement, status

**Files:**
- Create: `src/rules/stages.ts`, `src/rules/stages.test.ts`

**Interfaces:**
- Consumes: `Plan` fields `slots: Record<string, (string|null)[]>` and `route: Record<string, string>` (routeGroup → chosen stage id), plus Task 4's functions (including `layoutOf`).
- Produces:
```ts
playedStages(stages: Stage[], route: Record<string,string>): Stage[]   // missing route choice → first stage of that group
isPlayed(stageId: string, plan: Plan, period: Period): boolean
useCount(plan: Plan, period: Period, charId: string): number           // appearances in played stages only
usesLeft(plan: Plan, period: Period, charId: string): number           // maxUses − useCount (can go negative)
canPlace(plan: Plan, period: Period, catalog: Catalog, target: { stageId: string; slot: number }, charId: string, from?: { stageId: string; slot: number }): Result
planStatus(plan: Plan, period: Period): { filled: number; total: number; emptySlots: number; unused: string[] }
```
- `canPlace` reasons, checked in this order: `"Not in your roster"` (not in `rosterMembers`), eligibility reason, `"Already in this stage"` (the same id in another slot of the target stage, ignoring `from` when it's in that stage), `"No uses left"` (only when the target is played: `usesLeft`, plus 1 if `from` is a played slot, must be ≥ 1 after excluding any id already in the target slot). An unplayed route stage is a draft: skip the uses check.
- `planStatus`: `total` = number of played stages. `filled` = played stages with every slot set. `emptySlots` = empty slots in played stages. `unused` = roster members with `useCount === 0`, in roster order.

- [ ] **Step 1: Write the failing tests** (on `fx.period`):
```ts
test('route picks one fork stage', () => expect(playedStages(stages, { '7': '7B' }).map(s => s.id)).toEqual(['1','2','3','4','5','6','7B','8','9','10','11','12']));
test('default route is first of group', () => expect(playedStages(stages, {}).some(s => s.id === '7A')).toBe(true));
test('unchosen route does not use a slot', () => {        // kafka in 1, 2 and 7B; route 7A
  expect(usesLeft(plan, fx.period, 'kafka')).toBe(0);
});
test('route switch recounts', () => {                    // same plan, route 7B → kafka in 1, 2, 7B
  expect(usesLeft({ ...plan, route: { '7': '7B' } }, fx.period, 'kafka')).toBe(-1);
});
test('no uses left', () => expect(canPlace(planKafkaTwice, fx.period, fx.catalog, { stageId: '3', slot: 0 }, 'kafka')).toEqual({ ok: false, reason: 'No uses left' }));
test('moving between played stages frees a use', () =>
  expect(canPlace(planKafkaTwice, fx.period, fx.catalog, { stageId: '3', slot: 0 }, 'kafka', { stageId: '1', slot: 0 }).ok).toBe(true));
test('same char twice in a stage', () => expect(canPlace(planKafkaIn1, fx.period, fx.catalog, { stageId: '1', slot: 1 }, 'kafka')).toEqual({ ok: false, reason: 'Already in this stage' }));
test('draft route ignores uses', () => expect(canPlace(planKafkaTwice, fx.period, fx.catalog, { stageId: '7B', slot: 0 }, 'kafka').ok).toBe(true));
test('not in roster', () => expect(canPlace(emptyPlanFixture, fx.period, fx.catalog, { stageId: '1', slot: 0 }, 'kafka')).toEqual({ ok: false, reason: 'Not in your roster' }));
test('status counts', () => expect(planStatus(planOneFullStage, fx.period)).toEqual({ filled: 1, total: 12, emptySlots: 44, unused: ['c05'] }));
```
- [ ] **Step 2:** Run `npx vitest run src/rules/stages.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: route, uses and placement rules`.

---

### Task 6: Rules: problems (flag, never delete)

**Files:**
- Create: `src/rules/problems.ts`, `src/rules/problems.test.ts`

**Interfaces:**
- Produces:
```ts
export type ProblemKind = 'unknown'|'banned'|'overUse'|'notInRoster'|'rosterOver'|'notOwned';
export interface Problem { kind: ProblemKind; charId?: string; stageId?: string; message: string }
findProblems(plan: Plan, period: Period, catalog: Catalog, owned?: Set<string>): Problem[]
problemsFor(problems: Problem[], charId: string, stageId?: string): Problem[]   // for portrait warnings
```
- Messages: `unknown` → `"Character not in data (id X)"`. `banned` → the eligibility reason. `overUse` → `"Used N times (max M)"`, one per character (not per slot). `notInRoster` → `"Not in your roster"`, one per slot. `rosterOver` → `"Roster has N (max M)"`. `notOwned` (only when `owned` is passed; skip trials and the friend) → `"You don't own this character"`.
- Unknown IDs never throw anywhere in the app. The UI renders them as a grey "?" portrait.

- [ ] **Step 1: Write the failing tests:**
```ts
test('keeps banned and unknown', () => {
  const plan = { ...base, roster: ['danheng','ghost'], slots: { ...base.slots, '1': ['danheng','ghost',null,null] } };
  const before = structuredClone(plan);
  const kinds = findProblems(plan, fx.period, fx.catalog).map(p => p.kind);
  expect(kinds).toEqual(expect.arrayContaining(['banned','unknown']));
  expect(plan).toEqual(before);                                      // pure: nothing removed
});
test('overUse after route switch', ...);   // kafka in 1, 2, 7B, route 7B → one overUse "Used 3 times (max 2)"
test('notInRoster', ...);                  // slot holds kafka, roster lacks kafka → notInRoster with stageId '1'
test('rosterOver', ...);                   // 25 roster ids → "Roster has 25 (max 24)"
test('notOwned only for viewer', ...);     // owned Set without kafka → notOwned; trial robin and the friend are never flagged
```
- [ ] **Step 2:** Run `npx vitest run src/rules/problems.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: plan problem detection`.

---

### Task 7: Plan reducer and storage

**Files:**
- Modify: `src/plan/plan.ts`
- Create: `src/plan/plan.test.ts`, `src/plan/storage.ts`, `src/plan/storage.test.ts`

**Interfaces:**
- Produces:
```ts
export interface Plan { v: 1; periodId: string; difficulty: string; roster: string[]; friend: string|null;
  slots: Record<string, (string|null)[]>; route: Record<string,string>; notes: Record<string,string> }
export const NOTE_MAX = 60;
emptyPlan(period: Period, difficulty = '4'): Plan          // every stage gets `slots` nulls; route = first stage per group
export type PlanAction =
  | { type: 'toggleRoster'; charId: string } | { type: 'setFriend'; charId: string|null }
  | { type: 'place'; stageId: string; slot: number; charId: string; from?: { stageId: string; slot: number } }
  | { type: 'clear'; stageId: string; slot: number } | { type: 'setRoute'; group: string; stageId: string }
  | { type: 'setNote'; stageId: string; text: string } | { type: 'replace'; plan: Plan };
export interface PlanCtx { period: Period; catalog: Catalog; owned: Set<string> }
planReducer(ctx: PlanCtx): (plan: Plan, action: PlanAction) => Plan
// storage.ts
export type OwnedMap = Record<string, number|null>;       // id → eidolon (null = unknown)
loadOwned(): OwnedMap | null                               // null = never set (first visit)
saveOwned(o: OwnedMap): void
loadPlan(period: Period): Plan                             // falls back to emptyPlan
savePlan(plan: Plan): void
ownedSet(o: OwnedMap): Set<string>
```
- The reducer enforces the rules. `toggleRoster` (add) uses `canAddToRoster`, `setFriend` uses `canSetFriend`, `place` uses `canPlace`. An invalid action returns the **same object**, so the UI checks the rule first to get the reason. A `place` with `from` clears the source slot. `toggleRoster` (remove) and changing `setFriend` leave the slots untouched (Review Focus 5). `setNote` trims to `NOTE_MAX`.
- Storage keys: `iop.owned.v1` and `iop.plan.v1.<periodId>`. When loading a plan, missing stage arrays are filled with nulls and stage ids that no longer exist are dropped. Corrupt JSON, the wrong `v` or a non-object returns the fallback and never throws.

- [ ] **Step 1: Write the failing tests:**
```ts
test('place then move clears source', ...);                 // place kafka at 1/0, place kafka at 3/2 from 1/0 → 1/0 null, 3/2 kafka
test('invalid place returns same plan', () => { const r = reduce(plan, { type: 'place', stageId: '1', slot: 1, charId: 'kafka' }); expect(r).toBe(plan); }); // kafka already in 1
test('remove keeps slots', () => {                          // kafka in roster and in stage 1; toggleRoster kafka
  const r = reduce(plan, { type: 'toggleRoster', charId: 'kafka' });
  expect(r.roster).not.toContain('kafka'); expect(r.slots['1'][0]).toBe('kafka');
});
test('note capped at 60', () => expect(reduce(plan, { type: 'setNote', stageId: '1', text: 'x'.repeat(80) }).notes['1']).toHaveLength(60));
test('corrupt storage', () => { localStorage.setItem('iop.plan.v1.p1', '{not json'); expect(loadPlan(fx.period)).toEqual(emptyPlan(fx.period)); });
test('first visit owned is null', () => expect(loadOwned()).toBeNull());
test('round trip owned', ...);                              // save { '1310': 2, kafka: null } → load equal
test('stale stage ids dropped, new stages filled', ...);    // stored plan has stage '13' and lacks '12'
```
- [ ] **Step 2:** Run `npx vitest run src/plan`. Expected: FAIL.
- [ ] **Step 3:** Implement the reducer and storage.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: plan reducer and local storage`.

---

### Task 8: Share link

**Files:**
- Create: `src/plan/share.ts`, `src/plan/share.test.ts`

**Interfaces:**
- Produces: `encodePlan(plan: Plan): string` (the part after `#plan=`), `decodePlan(encoded: string): Plan | null`, `shareUrl(plan: Plan, base: string): string`, `readShareHash(hash: string): Plan | null` (handles `#plan=...`; returns `null` for any other hash).
- Format: `lz-string.compressToEncodedURIComponent(JSON.stringify(compact))` with `compact = { v: 1, p: periodId, d: difficulty, r: roster, f: friend, s: slots, rt: route, n: notes }`. Empty slots are `""` rather than `null` (keep `null` in `Plan`). Notes are trimmed to `NOTE_MAX` when encoding. Decoding checks the shape (arrays of strings, `v === 1`) and returns `null` on any mismatch.

- [ ] **Step 1: Write the failing tests:**
```ts
test('round trip', () => expect(decodePlan(encodePlan(fullPlan))).toEqual(fullPlan));
test('notes trimmed on encode', () => expect(decodePlan(encodePlan(planWith80CharNote))!.notes['1']).toHaveLength(60));
test('garbage hash', () => { expect(decodePlan('%%%')).toBeNull(); expect(decodePlan(encodePlan(fullPlan).slice(0, 40))).toBeNull(); });
test('wrong version', ...);                          // compact with v: 2 → null
test('full plan link stays short', () => expect(shareUrl(fullPlan, 'https://x.pages.dev/').length).toBeLessThan(2000));
test('owned set never included', () => expect(JSON.stringify(decodePlanRaw(encodePlan(fullPlan)))).not.toMatch(/owned/));
```
- [ ] **Step 2:** Run `npx vitest run src/plan/share.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: compressed share links`.

---

### Task 9: HoYoLAB import parser

**Files:**
- Create: `src/import/hoyolab.ts`, `src/import/hoyolab.test.ts`, `src/import/__fixtures__/avatar-info.sample.json`

**Interfaces:**
- Consumes: `Catalog`, `OwnedMap`.
- Produces:
```ts
export type ImportResult = { ok: true; owned: OwnedMap; unknownIds: string[] } | { ok: false; error: string };
parseHoyolab(text: string, catalog: Catalog): ImportResult
diffOwned(prev: OwnedMap, next: OwnedMap): { added: string[]; removed: string[] }
```
- Reads `data.avatar_list[].id` → `String(id)` and `.rank` → eidolon (an integer 0–6, otherwise `null`). Ignores every other field. IDs not in the catalog go into `unknownIds` and are left out of `owned`. Surrounding whitespace is trimmed before parsing.
- Exact error strings:
  - not JSON: `"That isn't the HoYoLAB response. Copy everything from the avatar/info request's Response tab."`
  - `retcode !== 0`: `` `HoYoLAB returned an error (retcode ${retcode}). Refresh Battle Chronicle while logged in and copy again.` ``
  - no `data.avatar_list` array: `"No character list found. Make sure you copied the avatar/info request, not another one."`
- The fixture is **synthetic** (no real account data). It has `retcode: 0`, a `data` with `avatar_list` holding 3 entries (ids 1310 rank 2, 1005 rank 0, 99999 rank 1), each with a decoy `level`, `relics: []` and `equip: {}`, plus a decoy `property_info: {}`.

- [ ] **Step 1: Write the failing tests:**
```ts
test('reads owned and eidolon', () => {
  const r = parseHoyolab(sample, catalogWith(['1310','1005']));
  expect(r).toEqual({ ok: true, owned: { '1310': 2, '1005': 0 }, unknownIds: ['99999'] });
});
test('cut-off text', () => expect(parseHoyolab(sample.slice(0, 200), cat)).toMatchObject({ ok: false, error: expect.stringContaining("isn't the HoYoLAB response") }));
test('html error page', () => expect(parseHoyolab('<!DOCTYPE html><html>', cat).ok).toBe(false));
test('logged out', () => expect(parseHoyolab('{"retcode":-100,"message":"Please login","data":null}', cat))
  .toEqual({ ok: false, error: 'HoYoLAB returned an error (retcode -100). Refresh Battle Chronicle while logged in and copy again.' }));
test('wrong request (index)', () => expect(parseHoyolab('{"retcode":0,"data":{"stats":{},"avatar_list":null}}', cat))
  .toEqual({ ok: false, error: 'No character list found. Make sure you copied the avatar/info request, not another one.' }));
test('diff', () => expect(diffOwned({ a: 0, b: 1 }, { b: 2, c: null })).toEqual({ added: ['c'], removed: ['a'] }));
```
- [ ] **Step 2:** Run `npx vitest run src/import`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: HoYoLAB avatar/info import parser`.

---

### Task 10: App shell, header, footer, portrait

**Files:**
- Create: `src/ui/usePlanner.ts`, `src/ui/Header.tsx`, `src/ui/Footer.tsx`, `src/ui/Portrait.tsx`, `src/ui/Portrait.test.tsx`, `src/ui/Toast.tsx`
- Modify: `src/ui/App.tsx`, `src/ui/App.test.tsx`, `src/styles/app.css`

**Interfaces:**
- Consumes: everything from Tasks 2–9.
- Produces:
```ts
usePlanner(): {
  period: Period; setPeriodId(id: string): void; periods: Period[];
  owned: OwnedMap | null; setOwned(o: OwnedMap): void;
  plan: Plan; dispatch(a: PlanAction): void;            // persists the own plan on every change (not while viewing a shared one)
  viewing: 'own' | 'shared'; saveShared(): void; leaveShared(): void;
  problems: Problem[]; toast(msg: string): void;
}
Portrait(props: { char: Character | undefined; id: string; size?: 44 | 48; usesLeft?: number; trial?: boolean; friend?: boolean;
  fortune?: boolean; fairwind?: boolean; eidolon?: number | null; dimmed?: boolean; reason?: string; warning?: string; notOwned?: boolean; selected?: boolean })
```
- Portrait conventions (spec §5): Fortune = `--fortune` border with a soft glow, Fairwind = `--fairwind` border with a glow, a "T" badge for trials, an "F" badge for the friend, uses left in a bottom-right corner badge, "E2" bottom-left when the eidolon is known, greyscale when `dimmed`, a red "!" top-right when there's a `warning`. Its `title` and `aria-label` are `"<Name> · <Element> · <Path>"` plus `" · <reason or warning>"`. An unknown char shows a grey "?" tile labelled `"Unknown character (id X)"`. On touch devices a long-press (500 ms) shows the same label in a toast, because `title` tooltips don't appear on phones.
- Header: logo text, tabs `1 · Roster {count}/{max}`, `2 · Stages`, `3 · Overview` (active tab in `--gold`), period `<select>`, status chip `PREVIEW` or `LIVE`, banned chips (element icon + name, path name), and a "My characters" button.
- Footer: the exact copy from Global Constraints, plus links from `config.ts`. The repo link is hidden while `REPO_URL` is empty.
- On first visit (`loadOwned() === null`), My Characters (Task 11) opens automatically.

- [ ] **Step 1: Write the failing tests:**
```tsx
test('portrait label and badges', () => {
  render(<Portrait id="ff" char={fx.catalog.get('ff')} usesLeft={1} fortune eidolon={2} />);
  const el = screen.getByLabelText('ff-name · Fire · Destruction');
  expect(el).toHaveClass('fortune'); expect(screen.getByText('1')).toBeInTheDocument(); expect(screen.getByText('E2')).toBeInTheDocument();
});
test('unknown portrait', () => { render(<Portrait id="ghost" char={undefined} />); expect(screen.getByLabelText('Unknown character (id ghost)')).toBeInTheDocument(); });
test('header shows bans and roster count', () => {        // App with p1 data, empty storage
  render(<App />);
  expect(screen.getByText('1 · Roster 0/24')).toBeInTheDocument();
  expect(screen.getByText('Imaginary')).toBeInTheDocument(); expect(screen.getByText('The Hunt')).toBeInTheDocument();
  expect(screen.getByText(/Unofficial fan tool\. Not affiliated with HoYoverse\./)).toBeInTheDocument();
});
```
- [ ] **Step 2:** Run `npx vitest run src/ui`. Expected: FAIL.
- [ ] **Step 3:** Implement the hook, the components and the styles (from `.min` in `design/style-options.html`, with the gold accents only where Global Constraints allows).
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npm run dev` and check the header and footer in the browser pane at 1280 px and 375 px.
- [ ] **Step 5:** Commit `feat: app shell, header, footer, portrait`.

---

### Task 11: My Characters dialog and import box

**Files:**
- Create: `src/ui/MyCharacters.tsx`, `src/ui/ImportBox.tsx`, `src/ui/MyCharacters.test.tsx`

**Interfaces:**
- Consumes: `owned`, `setOwned`, `parseHoyolab`, `diffOwned`, `allCharacters`.
- Produces: `<MyCharacters open onClose />` (a `<dialog>`, reopened from the header button).

- Grid of `allCharacters` with Element and Path filter chips (icons from `public/icons`) and a name search. Clicking toggles owned, keeping any known eidolon. The header line reads `"{n} owned"`.
- `ImportBox`:
  - A `<textarea>` with the placeholder `"Paste the avatar/info response here, or drop a .json file"`. It is also a drop target, and there is a "Choose file" button that reads the file with `File.text()`.
  - The help text lists the 5 steps from spec §3: open Battle Chronicle → F12 → Network → filter `avatar/info` → refresh → click the request → Response → copy all (or right-click → Save as .json).
  - On success, show the confirm text `"Replace your owned list? +{added} added, −{removed} removed."`, followed by `" {k} not recognised (newer than our data)."` when `k > 0`, with **Replace** / **Cancel** buttons.
  - On error, show the error string and leave owned unchanged.

- [ ] **Step 1: Write the failing tests:**
```tsx
test('click toggles owned', async () => { ...click portrait 'Firefly'... expect(setOwned).toHaveBeenCalledWith({ '1310': null }); });
test('paste shows diff then replaces', async () => {      // owned { '1005': 0 }, paste fixture (1310 r2, 1005 r0, 99999)
  await user.click(textarea); await user.paste(sample);
  expect(screen.getByText('Replace your owned list? +1 added, −0 removed. 1 not recognised (newer than our data).')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Replace' }));
  expect(setOwned).toHaveBeenCalledWith({ '1310': 2, '1005': 0 });
});
test('bad paste keeps owned', async () => { await user.paste('{"retcode":-100}'); expect(screen.getByText(/retcode -100/)).toBeInTheDocument(); expect(setOwned).not.toHaveBeenCalled(); });
test('dropped file is read', ...);                        // fireEvent.drop with a File holding the sample → same confirm text
```
- [ ] **Step 2:** Run `npx vitest run src/ui/MyCharacters.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement the dialog and the import box.
- [ ] **Step 4:** Run the tests. Expected: PASS. Manual check: paste a real 1.7 MB response copied from Battle Chronicle in Brave. The UI must not freeze for more than about 1 s, and the counts must look right.
- [ ] **Step 5:** Commit `feat: My Characters dialog with HoYoLAB import`.

---

### Task 12: Roster tab

**Files:**
- Create: `src/ui/RosterTab.tsx`, `src/ui/RosterTab.test.tsx`

**Interfaces:**
- Consumes: `rosterPool`, `rosterCount`, `canAddToRoster`, `canSetFriend`, `eligibility`, `dispatch`.

- Sections: **Trials** (always shown), **Your characters** (the owned pool minus trials, sorted by rarity then name), **Friend** (one slot that opens a picker of `allCharacters` with search).
- Each portrait is selected (in the roster) or not. Ineligible portraits are dimmed with the reason shown under the grid when hovered or tapped. A blocked click shows the reason in a toast.
- A counter `"{count}/{max}"` sits at the top, plus a "Clear roster" button (with a confirm) that clears the roster and friend but keeps the slots (they get flagged).

- [ ] **Step 1: Write the failing tests:**
```tsx
test('banned shows reason', ...);                 // fx-style data: owned danheng → dimmed, aria-label contains 'Imaginary is banned'
test('full roster blocks 25th', ...);             // 24 in roster, click another → toast 'Roster full (24/24)', count stays 24/24
test('friend picker rejects banned', ...);        // pick topaz as friend → toast 'The Hunt is banned'; pick sw999 → F badge shown
test('trial owned appears once', ...);            // owned includes robin → one robin portrait (in Trials)
```
- [ ] **Step 2:** Run `npx vitest run src/ui/RosterTab.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement the tab.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: roster tab`.

---

### Task 13: Stages tab (route map, cards, drag and drop, tap-to-place)

**Files:**
- Create: `src/ui/stages/StagesTab.tsx`, `Pool.tsx`, `RouteMap.tsx`, `StageCard.tsx`, `StatusStrip.tsx`, `src/ui/stages/StagesTab.test.tsx`

**Interfaces:**
- Consumes: `canPlace`, `usesLeft`, `playedStages`, `isPlayed`, `planStatus`, `problemsFor`, `dispatch`.
- **Drag and drop (dnd-kit):**
  - Draggable ids are `pool:<charId>` and `slot:<stageId>:<i>`. Droppable ids are `slot:<stageId>:<i>` and `pool` (dropping on the pool clears the slot).
  - Sensors: `PointerSensor({ activationConstraint: { distance: 4 } })`, `TouchSensor({ activationConstraint: { delay: 150, tolerance: 5 } })`, `KeyboardSensor`.
  - `onDragEnd` checks `canPlace` first and dispatches `place` (with `from` when dragged from a slot), or `clear` when dropped on the pool. A rejected drop shows the reason in a toast.
  - Dropping onto a filled slot replaces its occupant. Moving from a slot to a filled slot swaps the two, if both placements are valid.
- **Tap-to-place:**
  - Tapping a pool portrait selects it (gold ring). Tapping a slot places the selected character.
  - Tapping a filled slot with nothing selected selects that slot's character to move. Tapping the pool then clears that slot.
  - `Escape` or tapping the selected character again cancels.
- **Pool:** roster members only (roster + friend), with filter chips and the uses-left badge. Characters with 0 uses are dimmed but can still be dragged (so the drop shows why it's blocked).
- **RouteMap:** nodes in route order with the fork drawn as two stacked nodes. Shapes are a circle (normal), a diamond (elite) and a triangle (boss), with the enemy icon from `/enemies/<icon>` or a generic glyph per type. The unchosen route node is dimmed. Clicking a node scrolls to `#stage-<id>`.
- **StageCard:**
  - The enemy block shows the icon (or a fallback), "Stage {id}", the enemy name (or "Normal wave" when there's no enemy), a type tag, and weakness icons (the row is hidden when there are none).
  - Then the slots and a note `<input maxLength={60}>`.
  - On route stages there's a toggle `"Use this route"`; the unchosen route card is shown at `opacity .4` with the label `"Other route (draft)"`.
- **StatusStrip:** `"Stages filled {filled}/{total}"`, `"Empty slots {emptySlots}"`, `"Unused roster {n}"` (names shown on hover), and a problem count that scrolls to the first warning.
- **Sections:** "Stages 1–6", "Stages 7–9 · fork at 7, pick a route", "Boss stages 10–12". Two cards per row on PC.
- **Mobile (≤ 768 px):** one card per row, and the pool becomes a bottom drawer with a `"Roster ▲"` handle.

- [ ] **Step 1: Write the failing tests** (testing-library, tap flow; dnd-kit drags are checked by hand):
```tsx
test('tap to place lowers uses', async () => {
  await user.click(poolPortrait('kafka')); await user.click(slot('1', 0));
  expect(slotPortrait('1', 0)).toHaveAccessibleName(/kafka/); expect(poolBadge('kafka')).toHaveTextContent('1');
});
test('no uses left is blocked with reason', ...);   // kafka in 1 and 2, tap kafka then slot 3/0 → toast 'No uses left', slot empty
test('same char twice blocked', ...);               // → toast 'Already in this stage'
test('route switch dims and recounts', ...);        // kafka in 1, 2, 7B; click 'Use this route' on 7B → 7A card dimmed, kafka badge shows -1 and a '!' warning
test('status strip', ...);                          // one full stage → 'Stages filled 1/12'
test('missing enemy data falls back', ...);         // stage 1 shows 'Normal wave', no weakness row; stage 3 shows 'Argenti'
```
- [ ] **Step 2:** Run `npx vitest run src/ui/stages`. Expected: FAIL.
- [ ] **Step 3:** Implement the tab and its components.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Manual check in the browser pane** at 1280 px and 375 px:
  - drag pool → slot
  - drag slot → slot (move and swap)
  - drag slot → pool (clear)
  - drag a 0-use character (rejected with a toast)
  - touch drag in the mobile emulation
  - keyboard drag (Space, arrows, Space)
  - the drawer opens and closes
- [ ] **Step 6:** Commit `feat: stages tab with route map, drag and drop, tap-to-place`.

---

### Task 14: Overview tab, PNG export, share link, shared-plan banner

**Files:**
- Create: `src/ui/OverviewTab.tsx`, `src/ui/SharedBanner.tsx`, `src/ui/OverviewTab.test.tsx`
- Modify: `src/ui/usePlanner.ts` (read `location.hash` once on load)

**Interfaces:**
- Consumes: `playedStages`, `encodePlan`, `shareUrl`, `readShareHash`, `findProblems` (with `owned` while viewing).
- **Overview:**
  - A header with the period name and status, the bans, and a roster strip (the 24 small portraits).
  - Then one row per played stage in route order: a label block (stage number + type colour: normal `--mute`, elite `--elite`, boss `--boss`), the enemy icon and name, 4 portraits and the note.
  - Buttons: **Export PNG** (`toPng(node, { pixelRatio: 2, backgroundColor: '#111214' })`, downloads `isee-odyssey-<periodId>.png`) and **Copy share link** (`navigator.clipboard.writeText(shareUrl(plan, location.origin + location.pathname))`, then the toast `"Link copied"`).
- **Shared links:**
  - On load, a valid `#plan=` switches the app to `viewing: 'shared'`: the link's plan is shown and not saved.
  - The banner reads `"Viewing a shared plan"`, with **Save as my plan** (confirm `"Replace your plan for {period}?"` when your own plan has any roster) and **Back to my plan**. Both clear the hash.
  - If the plan's `periodId` is unknown, show the toast `"This plan is for a period this site doesn't have."` and open your own plan.
  - An invalid `#plan=` shows the toast `"This share link is broken or from a newer version."` and opens your own plan.
  - Characters the viewer doesn't own get the `notOwned` marker.

- [ ] **Step 1: Write the failing tests:**
```tsx
test('overview lists played stages only', ...);     // route 7A → 12 rows, a row for '7A', none for '7B'
test('shared plan banner and save', async () => {
  location.hash = '#plan=' + encodePlan(fullPlan); render(<App />);
  expect(screen.getByText('Viewing a shared plan')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save as my plan' }));
  expect(loadPlan(p1)).toEqual(fullPlan); expect(location.hash).toBe('');
});
test('broken link message', ...);                   // '#plan=zzz' → toast text, own plan shown
test('shared plan with banned char', ...);          // shared plan has an Imaginary non-Fairwind char in stage 1 → portrait has '!' warning, plan not altered
test('copy link', ...);                             // mock clipboard → called with a URL containing '#plan=' and toast 'Link copied'
```
- [ ] **Step 2:** Run `npx vitest run src/ui/OverviewTab.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement the tab, the banner and the hash handling.
- [ ] **Step 4:** Run the tests. Expected: PASS. Manual check: export a PNG and open it (portraits, enemy names and notes must be visible). Paste a copied link into a new tab: the banner should show.
- [ ] **Step 5:** Commit `feat: overview, PNG export, share links`.

---

### Task 15: Motion and drag feel (apple-design skill)

**Files:**
- Modify: `src/styles/app.css`, `src/ui/stages/StagesTab.tsx`, `Pool.tsx`, `StageCard.tsx`, `src/ui/Toast.tsx`, `src/ui/Header.tsx`

- [ ] **Step 1:** Read `https://github.com/emilkowalski/skills` (the `apple-design` skill's SKILL.md and its files) **before installing**. Tell the user what it contains and install it only with their OK (`npx skills add https://github.com/emilkowalski/skills --skill apple-design -a claude-code`). Use it for motion only, not for the visual style.
- [ ] **Step 2:** Apply the skill's guidance to:
  - the dnd-kit `DragOverlay`: the lifted portrait scales and casts a shadow, and the source slot shows a ghost
  - the drop animation
  - slot hover and invalid-target feedback (a short shake, plus the toast)
  - tab content transitions, the toast enter and exit, and the drawer slide
  
  Keep durations ≤ 200 ms for direct manipulation. Everything must turn off under `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 3:** Run `npm test`. Expected: all PASS (motion must not break the tests). Manual check in the browser pane at desktop and mobile size, with reduced motion both on and off.
- [ ] **Step 4:** Commit `feat: motion polish for drag and drop and transitions`.

---

### Task 16: Docs and release check

**Files:**
- Create: `README.md` (what it is, `npm i`, `npm run dev`, `npm test`, `npm run build`, data sources and credits, the disclaimer), `UPDATING.md`

`UPDATING.md` covers, in plain steps:
1. A new period: copy `p1.json` → `p2.json`, change the id, name, dates, status, bans, trials, Fortune, Fairwind and enemies, then run `npm test` (it catches unknown character ids).
2. A new character: run `npm run data:characters`. If it's still missing, add it to `characters.manual.json` and save its icon to `public/icons/characters/<id>.png`.
3. Enemy icons: put PNGs in `public/enemies/` and set `enemy.icon` to the filename. Fill `weaknesses` only after confirming them in-game.
4. Switch `status` to `"live"` once the rules are confirmed in-game.
5. A push to GitHub redeploys the site.

- [ ] **Step 1:** Write both docs.
- [ ] **Step 2:** Run `npm test` and `npm run build`. Expected: all PASS, and the build has no TypeScript errors. Run `npx vite preview` and click through every tab once at 1280 px and 360 px.
- [ ] **Step 3:** Commit `docs: README and UPDATING guide`.

Deployment (GitHub → Cloudflare Pages) is **not** part of this plan. It's step 5 in `CLAUDE.md`: explain it first, and the user does every signup.
