# Isee's Odyssey Planner: Design

Date: 2026-12-16 · Status: draft for approval

## 1. Intent and why

Honkai: Star Rail v5.0 (about 2 months away) replaces Pure Fiction with a new mode, **Isee's Odyssey**. At Difficulty 4 you build a roster of 24 characters, then clear 12 stages, and each character can be used at most twice. Every challenge period (about 6 weeks) brings new trial characters, buffed characters, and a banned Element and Path. Players already plan this by hand in tier-list tools and draw arrows on screenshots (the user's reference image).

We are building a **free, community website** for planning a run. Pick your 24, assign teams to the 12 stages along the route, and let the site enforce the rules. Then share the plan as a link or an image. The user (an HSR content creator) will host it and update each period's data.

Source of the rules: HoYoLAB Developer Radio v4.8, https://www.hoyolab.com/article/47788144. All of it is marked "still in development", so the rules must live in data, not code, wherever practical.

## 2. Game rules the site models (from the announcement)

- **Roster size by difficulty:** D1 = 8, D2 = 12, D3 = 16, D4 = 24 characters.
- **D4:** 12 stages, and each roster character can be used at most 2 times across the stages you play.
- **Per period:**
  - **4 trial characters** are provided and usable by everyone.
  - You can **borrow 1 character from a friend** (any character).
  - **Fortune Sailmates** get buffs. This is information only: highlight them.
  - **Special rules:** characters that break the rule can't be added. Period 1 bans the **Imaginary** element and the **The Hunt** path.
  - **Fairwind Sailmates** are exempt from the special rules. Period 1 examples: Silver Wolf LV.999 and Ashveil.
- **Stage map:** stages 1–6 in a line, then a **fork at stage 7** with two nodes, then 8, 9, then three boss stages 10, 11 and 12. Since 24 characters × 2 uses = 48 slots = 12 stages × 4, we treat the fork as a **route choice**: you play either 7A or 7B, so a run is 12 stages. If the release shows otherwise, only the data file changes.
- **Out of scope** (decided during a run, so it can't be planned): the mid-run "enhancement chances" and Variable Dice.

**Builder's calls where the announcement is silent.** These are stored as flags in each period file, so a release-day change is a data edit, not a code change:
- **Trials** are optional roster picks. They take roster slots (they count toward 24), are always eligible (never banned), and can be removed. A trial you also own counts once. Flag: `trialsCountTowardRoster: true`.
- **Friend:** one character of your choice, owned or not. It **counts toward the 24** and **must obey the period ban** unless it's Fairwind (or a trial). Flags: `friendCountsTowardRoster: true`, `friendObeysRules: true`.
- **Stages:** each stage has 4 slots, including bosses. Slots per stage live in the stage layout data (`slots: 4`) so boss stages can change. Stage types (normal/elite/boss) and enemies come from the period file (see section 6).

## 3. Goals, non-goals, anti-goals

**Goals**
- Three tabs. **1 · Roster**: pick your 24. **2 · Stages**: assign teams. **3 · Overview**: a tier-list style summary to screenshot or export.
- Every rule above is enforced or flagged live, so the user never has to count by hand.
- Owned characters are set once by clicking, and saved in the browser.
- Plans can be shared by link (no server) and exported as a PNG.
- Each period's data is updated by editing one JSON file. A push redeploys the site.
- It works on phone and PC, and it's free to run.

**Non-goals (v1)**
- Accounts, cloud saves, a database or backend.
- Team recommendations, damage calculations, tier ratings.
- Light Cone and relic tracking. (Eidolon is shown only when imported from HoYoLAB, see below.)

**Import owned characters from HoYoLAB (checked 2026-12-16 against a real account).**
- **Request:** `.../event/game_record/hkrpg/api/avatar/info?server=…&role_id=…&need_wiki=true`. The page signs it with its own headers, so the site **cannot call it**. The user copies the response by hand.
- **User steps (shown in the import dialog):** open Battle Chronicle → F12 → Network → type `avatar/info` in the filter → refresh → right-click the `info?…` request → Copy → Copy response. Steps 3 and 4 have a "Show me" picture (30/12/2026, `public/import/`: real browser panel, made-up data). Checked in Brave (Chromium) and the Firefox docs: same menu names.
- **Response shape:** `{ retcode: 0, data: { avatar_list: [...], equip_wiki, relic_wiki, property_info, recommend_property, relic_properties } }`. Only **owned** characters are listed. The test account had 71, matching "Characters Unlocked". About **1.7 MB**, because it includes relics, Light Cones and stats.
- **Fields used per `avatar_list` entry:** `id` (the same IDs as StarRailRes, e.g. 1415 Cyrene, 1310 Firefly; Trailblazer is 80xx per path) and `rank` (Eidolon, 0–6). Ignored: `level` (nearly always 80 at this content), `name` (has special characters like • and ★, so we match by `id` only), equip, relics, skills. For reference: `element` is lowercase ("imaginary"), and `base_type` is the path number (1 Destruction, 2 The Hunt, 3 Erudition, 4 Harmony, 5 Nihility, 6 Preservation, 7 Abundance, 8 Remembrance, 9 Elation).
- **Decision:** import **owned + Eidolon**. Portraits show a small E0–E6 badge where it's known.
- **Input:** a single box that takes a **paste or a dropped/picked .json file**. Parsing happens in the browser only, nothing is uploaded, and the raw JSON is not stored (only `{id: eidolon}` goes into localStorage).
- **Robustness:** reject the input with a clear message if `retcode !== 0` or there's no `data.avatar_list`. Unknown IDs (characters newer than our data) are listed as "not recognised, add to characters.manual.json" and skipped. The import **replaces** the owned set after a confirm and shows "added X, removed Y". Manual click-to-toggle stays as a fallback.
- Thai UI and a light theme. Both can be added later.
- Planning Difficulties 1–3. Their stage counts aren't announced, so the data model supports them but only D4 ships enabled.

**Anti-goals (a failure even if it "works")**
- Looking official, or being monetised: no ads, no paywall, and a clear fan disclaimer.
- Silently showing wrong rules. Period data must carry a visible status ("Preview, from the Developer Radio" vs "Live").
- Becoming painful to update each period. Updating is one JSON file plus, rarely, a new-character entry.

## 4. Approaches considered

1. **Static site, Vite + React + TypeScript (chosen).** GitHub repo → Cloudflare Pages auto-deploy. Free, the rules logic is testable, and data updates are just file edits.
2. **A single HTML file with plain JS.** The simplest hosting, but three views plus drag-and-drop plus rules in one file becomes fragile to maintain.
3. **Next.js + Supabase.** Would add logins and cloud saves, but brings a backend, upkeep and free-tier limits. Share links already cover sharing.

The user chose 1, on the recommendation, as a community site.

## 5. What the user sees

**Style: clean minimal base with HSR gold accents** (picked 2026-12-16 from `design/style-options.html`). It uses the `.min` look (neutral dark grey, thin borders, no ornaments) for the layout, panels and type. Gold is used for the active tab, section headings, the route map and the Fortune/Fairwind glow. No serif titles, slanted tabs or diamond dividers. Motion and drag-and-drop feel follow Emil Kowalski's `apple-design` skill. The layout follows mockup **A** (`design/layout-options.html`). A top bar shows the tabs, the period name and status, and the period's banned Element and Path.

**Portrait conventions everywhere:**
- Gold border = Fortune Sailmate. Teal border = Fairwind Sailmate. "T" badge = trial. "F" badge = friend.
- A corner badge shows uses left (2, 1 or 0).
- Greyed out = banned (and not Fairwind), or used up.
- Hover or long-press shows the name, Element and Path.

**First visit: "My characters" setup.** A full character grid with Element/Path filters and search. Click to toggle owned. Saved in localStorage. It can be reopened any time from the header.

**Tab 1 · Roster (24/24).** Since 2026-12-16 the roster is built as **6 team boxes of 4** (see `2026-12-16-team-first-flow-design.md`): tap a box, then tap or drag characters into it. The notes below still describe the pool and rules.
- The pool is your owned characters, plus the 4 trials (always shown and always allowed), plus a "Friend" slot where you pick any one character.
- Characters that break the period rule are shown greyed with a reason ("Imaginary is banned"), unless they're Fairwind.
- Click to add or remove from the roster. A counter shows x/24. You can't go past 24.
- If you own a trial character, it counts once.

**Tab 2 · Stages (layout A).**
- Left: your roster as a pool with filters, shown as your **6 team rows**. Each portrait shows uses left. Drag a row's grip onto a stage (or tap it, then tap a stage) to place the whole team; used-up members leave an outlined gap.
- Right: stage cards with 4 slots each, grouped "Stages 1–6" and "Stages 7–12". Stage 7 shows two side-by-side cards (7A and 7B) with a "use this route" toggle. The route you didn't pick is dimmed, kept as a draft, and doesn't count toward uses. Stages 10–12 are marked as boss stages.
- Drag from the pool to a slot, between slots, or out to remove. **Tap-to-place** works too: tap a portrait, then tap a slot. This is needed for phones.
- A character with 0 uses left can't be dropped. The same character can't appear twice in one stage.
- Each stage has a one-line note (e.g. "tried, failed", "needs E1").
- A status strip shows stages filled (x/12), empty slots, and roster members never used (wasted picks).
- On mobile the pool becomes a pull-up drawer.

**Enemies on the Stages tab (option C in `design/enemy-options.html`; the user may revisit it later).**
- **Route map** across the top of the Stages tab, in the in-game style. Node shape shows the stage type: circle = normal, diamond = elite, triangle = boss. Each elite and boss node shows its enemy icon. The fork at 7 is drawn as two nodes, and the unchosen route is dimmed. Clicking a node scrolls to its card.
- Each **stage card** starts with an enemy block (enemy icon, name, type tag, weakness Element icons), followed by the 4 team slots and the note.
- If enemy data is missing (no icon or no weaknesses), the card falls back to a generic icon for its type and hides the weakness row. Nothing breaks.
- The Overview tab and the PNG export show the enemy icon and name next to each stage row.

**Tab 3 · Overview.**
- Tier-list style rows, one per played stage in route order, with stage label, 4 portraits and note. The layout matches the user's screenshot style.
- A header shows the period, its bans and a small roster summary.
- **Export PNG** renders this view to an image. **Copy share link** puts the whole plan in the URL.

**Shared links.** Opening a link shows that plan in the planner with a banner: "Viewing a shared plan, Save as my plan". It doesn't overwrite your own plan until you click.

**Footer.** "Unofficial fan tool. Not affiliated with HoYoverse. Game assets © HoYoverse." Plus links to the source announcement and the GitHub repo.

## 6. Data

- **`characters.json`** is generated by a script from the community repo Mar-7th/StarRailRes (`index_new/en/characters.json`). It holds id, name, rarity, path, element and icon. Internal path names are mapped to the game's names: Warrior→Destruction, Rogue→The Hunt, Mage→Erudition, Shaman→Harmony, Warlock→Nihility, Knight→Preservation, Priest→Abundance, Memory→Remembrance, Elation→Elation. Icons are copied into the repo at script time, not hotlinked.
- **`characters.manual.json`** holds hand-added or overridden entries for characters newer than the community data.
- **`periods/<id>.json`**, one per challenge period:
  `{ id, name, status: "preview"|"live", start, end, bannedElements[], bannedPaths[], trials[], fortune[], fairwind[], difficulties: { "4": { roster: 24, maxUses: 2, stages: [ ...stage layout incl. fork ] } } }`.
  The site defaults to the period whose dates include today, else the next upcoming one. A period dropdown allows switching.
- **Stage layout** lives in each period file. Each stage is `{ id, type: "normal"|"elite"|"boss", slots: 4, routeGroup?, enemy?: { name, icon?, weaknesses?[] } }`. Enemy lineups rotate per period (like Memory of Chaos), so the user updates them with the period.
- **Enemy icons** aren't in the community data. They're PNGs the user drops into `public/enemies/` and references by filename. Weaknesses stay empty until confirmed in-game, never guessed.
- **Period 1** is entered from the Developer Radio as `status: "preview"`. The stage enemies come from the announcement's route map, as identified by the user:
  - Normal: 1, 2, 4, 6.
  - Elite: 3 Argenti · 5 Memory Zone Meme · 7A SAM (top fork) · 7B Yabuli (bottom fork) · 8 Cocolia · 9 Ichor Memosprite.
  - Trials: Phainon, Saber, Lingsha, Robin.
  - Fortune Sailmates: Himeko • Nova, Castorice, The Herta, Lingsha, Yunli, Jingliu, Jing Yuan, Bronya, Bailu, Hanya.
  - Fairwind Sailmates: Silver Wolf LV.999, Ashveil, Boothill, Rappa.
  - Bans: Imaginary element, The Hunt path.
  - Boss: 10 Pom-Pom · 11 Abundant Ebon Deer · 12 Dark SAM.

## 7. Saved state and sharing

- localStorage holds the owned set, plus one plan per period: roster, friend pick, slot assignments, chosen fork route and notes.
- **Share link:** the plan is serialised compactly and compressed into the URL hash (lz-string), so no server is involved. It includes the period id, roster, friend, assignments, fork route and **stage notes** (notes capped at 60 characters each). The owned set is **not** included.
- **Viewing someone else's plan:** it shows exactly as the sender built it. Characters the viewer doesn't own get a small "not owned" marker, but nothing is removed. "Save as my plan" keeps the plan with those markers, so the viewer can swap those characters out.
- If the data file later changes in a way that breaks a saved or shared plan (e.g. a character becomes banned), the plan still loads and the problems are flagged. Nothing is silently deleted.

## 8. Tech (builder's calls, stated)

Vite + React + TypeScript. dnd-kit (touch support). Vitest for the rules engine and share-link round-trips. html-to-image for PNG. lz-string for link compression. Plain CSS with variables. A public GitHub repo deployed to Cloudflare Pages on push. The rules (eligibility, uses left, route, roster cap) are kept as pure functions separate from the UI, so they're easy to test and to change when the real release lands.

## 9. Deployment and handover

The user has GitHub but no Cloudflare. At the end, explain the whole pipeline in plain terms before any signup (repo → Cloudflare Pages build → free URL → how a data edit redeploys). Then guide them through it, with the user doing every signup and approval. Include a short `UPDATING.md`: how to add a period file and a new character.

## 10. Left to the builder

File and folder structure, component breakdown, state management, exact share-link format, styling details, and test layout.
