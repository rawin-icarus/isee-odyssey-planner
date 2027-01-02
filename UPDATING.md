# Updating the planner

Each challenge period (about every 6 weeks) needs one new JSON file. Pushing it to GitHub redeploys the site.

## 1. Add a new period

1. Copy `src/data/periods/p1.json` to a new file, for example `src/data/periods/p2.json`.
2. Edit these fields:
   - `id`: the same as the file name (`"p2"`).
   - `name`: what the dropdown shows (`"Period 2"`).
   - `status`: `"preview"` until you've confirmed the rules in-game, then `"live"`.
   - `start` / `end`: the dates as `"2027-03-25"`, or `null` if unknown. `start` is the reset Monday: the site switches at 03:00 that day on the player's clock. The site opens the period whose dates include today, otherwise the next upcoming one, otherwise the newest undated one.
   - `bannedElements`: any of `Physical`, `Fire`, `Ice`, `Lightning`, `Wind`, `Quantum`, `Imaginary`.
   - `bannedPaths`: any of `Destruction`, `The Hunt`, `Erudition`, `Harmony`, `Nihility`, `Preservation`, `Abundance`, `Remembrance`, `Elation`, `Finality`.
   - `trials`, `fortune`, `fairwind`: lists of **character IDs**. Find an ID by searching the name in `src/data/characters.json`.
   - `rules`: the three yes/no switches (trials count toward the roster, the friend counts toward the roster, the friend obeys the bans).
   - `difficulties["4"].stages`: each stage's `type` (`normal`, `elite` or `boss`) and `enemy`. Stages that share a `routeGroup` are a fork: players play one of them.
3. Run `npm test`. It checks every period file: unknown character IDs, a missing `rules` or `difficulties["4"]`, duplicate stage IDs, and forks with only one stage. The deploy build runs the same tests, so a broken file can't go live.
4. Check it with `npm run dev`, then commit and push.

The ⓘ next to PREVIEW says "Preview: enemies and rules may change before 5.0." The text is in `src/ui/Header.tsx`: change the version there before you add a later period with the `preview` status.

The Extras row (8 more characters, optional) says "Optional, not confirmed". If the game confirms a roster of 32, delete that text in `src/ui/roster/TeamBoxes.tsx`.

If a period ever bans more than one element or one path, also raise the limit of one each in Custom (`readBans` in `src/plan/bans.ts` and `toggle` in `src/ui/BanEditor.tsx`). Custom's Trial, Fortune and Fairwind limits follow the period file by themselves.

## 2. Add a new character

1. Run `npm run data:characters`. It refreshes `src/data/characters.json` and `src/data/lightcones.json` (light cones) and downloads any new icons from StarRailRes. It also makes every icon small, so run it again after saving an icon by hand.
2. If the character still isn't there (StarRailRes hasn't added them yet), add an entry to `src/data/characters.manual.json`:
   ```json
   [
     { "id": "1601", "name": "New Character", "rarity": 5, "element": "Ice", "path": "Harmony", "icon": "/icons/characters/1601.png" }
   ]
   ```
   Then save a square PNG at `public/icons/characters/1601.png`. Use the same ID the game uses: it's the `id` in the HoYoLAB `avatar/info` response, and the import matches characters by it.
3. Manual entries replace generated ones with the same ID, so you can delete a manual entry once StarRailRes catches up.

### Preview characters (before their patch)
To let everyone plan with a character before its patch (no game ID yet), add a manual entry with a temporary ID starting `pre-` and `"preview": "<patch>"`, and save a square 256×256 PNG icon at `public/icons/characters/<id>.png` (leave `icon` as `""` if there's no art yet: the tile then shows initials):
```json
{ "id": "pre-ellen", "name": "Ellen", "rarity": 5, "element": "Ice", "path": "Destruction", "icon": "/icons/characters/pre-ellen.png", "preview": "4.8" }
```
Preview characters count as owned for everyone (never saved to anyone's list), sit in the **Upcoming** row on the roster with a gold patch chip (not in My characters), can be the friend pick, and get one legend line per patch.

In now (icons from Game8, 17/12/2026):
- 5.0: Firefly · Afterflare `pre-afterflare`, Trailblazer (Finality) `pre-tb-finality`, Hearthlorn `pre-hearthlorn`
- New path **Finality** (added to `PATHS`; its icon `public/icons/paths/Finality.png` is a cleaned-up copy of Game8's). Its filter button stays hidden until a released character has the path, so it appears by itself once the real 5.0 data is in.

**On each patch day (4.8, then 5.0):**
1. For 5.0 only: StarRailRes will name the Finality path with its own internal key. `npm run data:characters` stops with `Unknown path: <key>` until you add `<key>: 'Finality'` to `PATH_MAP` in `src/data/mapping.ts`. Also delete `public/icons/paths/Finality.png` first, so the official icon downloads (the script skips files that exist).
2. Run `npm run data:characters`. Check that the real characters arrived (search their names in `characters.json`, note their IDs).
3. Delete that patch's `pre-*` entries from `characters.manual.json`, and their `public/icons/characters/pre-*.png` icons.
4. If a character who is already in the data got a **second path** (like March 7th), add the name to `MULTI_PATH` in `src/data/multiPath.ts` and run `npm run data:characters` again. A test fails until you do.
5. In `src/plan/aliases.ts`, add each to `ALIASES`, e.g. `'pre-ellen': '<real id>'`. Plans and links made during the preview then load with the real characters, and anyone who had them in a team (not as the friend pick) gets them added to their owned list. The Trailblazer has two ids, one per gender (odd = male, even = female), so give both: `'pre-tb-finality': { male: '<odd id>', female: '<even id>' }`.
6. Run `npm run data:enemies` and add what it finds (see §3, Enemies players can pick).
7. Run `npm test`, then commit and push. Keep the aliases for good: old links can be opened any time.

## 3. Enemy icons and weaknesses

- Put enemy PNGs in `public/enemies/` (for example `argenti.png`) and set `"enemy": { "name": "Argenti", "icon": "argenti.png" }` in the period file.
- Add `"weaknesses": ["Fire", "Ice"]` from the enemy's page on the HSR Wiki or from the game. While they are not checked in this mode, keep `"enemyStatsUnconfirmed": true` in the period file (the card says "Usual values, may differ in this mode"); delete that line once confirmed. If weaknesses are left out, the card simply hides the weakness row.
- `"resistances": { "Ice": 20, "Wind": 40 }` works the same way (percent). It shows in the enemy card on the Roster page.

### Enemies players can pick (Custom)

In Custom, players choose each stage's enemy from `src/data/enemies.json`. **The rule: only enemies that have run in Memory of Chaos, Pure Fiction, Apocalyptic Shadow or Anomaly Arbitration, never an unreleased one, and one entry per boss whatever its forms.**

After a patch, and when a new season starts:
1. Run `npm run data:enemies`. It reads the HSR Wiki's season pages, skips seasons that haven't started, and lists elites and bosses that ran but aren't in the list. It changes nothing.
2. For each one, decide: elite or boss, or another form of a boss that is already there (then add the name to that boss's `also`, which is what search uses).
3. Add a line to `src/data/enemies.json`, in alphabetical order. `short` is what players call it and what stage cards show; `also` is for nicknames. Never change an `id` once it's live: saved plans and links use it.
4. Save its picture as a 96×96 WebP in `public/enemies/`.
5. Change the two counts in `src/data/enemies.test.ts`, then run `npm test`.

## 4. Publishing

Push to the `main` branch on GitHub. Cloudflare Workers builds the site (`npm run build`, output `dist/`) and publishes it in about a minute.

## 5. Feedback form

The footer's "Send feedback" link opens a form. Each message is emailed to you (through Resend), up to a daily cap. Messages over the cap are kept in Cloudflare storage for 30 days without an email. Spam protection: a hidden honeypot field plus Cloudflare Turnstile.

### One-time setup

1. **Turnstile (spam check).** Cloudflare dashboard → **Turnstile** → **Add widget**. Name it `isee-feedback`, add the hostnames `isee-odyssey-planner.ihsr.workers.dev` and `localhost`, and leave the mode on **Managed**. You get two keys:
   - **Site key** (public): paste it into `src/config.ts`, replacing the `''` in `TURNSTILE_SITE_KEY`. The "Send feedback" link only shows once this is set.
   - **Secret key**: keep it for step 4.
2. **Resend (sends the emails).** Sign up at resend.com **with the inbox you want feedback sent to** (without your own domain, Resend can only send to your own address). Go to **API Keys** → **Create API key** with permission **Sending access**, and copy the key for step 4.
3. **Storage.** Already done: the KV namespace `isee-feedback` is set up in `wrangler.jsonc`.
4. **Worker settings.** Cloudflare dashboard → **Workers & Pages** → `isee-odyssey-planner` → **Settings** → **Variables and Secrets** → **Add**:

   | Name | Type | Value |
   |------|------|-------|
   | `TURNSTILE_SECRET` | Secret | the Turnstile secret key |
   | `RESEND_API_KEY` | Secret | the Resend API key |
   | `FEEDBACK_TO` | Text | your inbox (the one you signed up to Resend with) |
   | `FEEDBACK_ENABLED` | Text | `true` |

   Optional: `FEEDBACK_DAILY_CAP` (Text, default `20` when not set). Keep all these settings in the dashboard only, never in `wrangler.jsonc`: anything declared there overwrites the dashboard on every deploy.
5. Commit the site key change and push. Then send yourself a test message from the live site.

### Day to day

- **Go through new feedback:** tell Claude "check feedback" (or type `/check-feedback`). It lists what's new and what it would do about it, and builds nothing until you pick. Messages you've decided on get the Gmail label `isee-handled`; remove the label to see one again.
- **Pause the form or stop emails:** set `FEEDBACK_ENABLED` to `false`. This takes effect right away with no redeploy, and the form tells visitors feedback is paused. Set it back to `true` to reopen.
- **Fewer or more emails:** add or change `FEEDBACK_DAILY_CAP` in the dashboard. After that many emails in a UTC day (07:00 Thailand time), messages are kept without an email.
- **Read kept messages:** dashboard → **Storage & databases** → **Workers KV** → `isee-feedback`. The keys starting with `held:` are messages, and each value holds the text. Or ask Claude, through the Cloudflare connector. They delete themselves after 30 days.
- **Gmail tip:** create a filter on subject `[Feedback]` that applies a label, so feedback is easy to find.
- **Flood guard:** past 200 kept messages in one day, extra messages are refused politely, so the free storage quota isn't used up.

### Testing locally

1. Copy `.dev.vars.example` to `.dev.vars`. It uses Cloudflare's always-pass test keys and "dry run", which prints the email in the terminal instead of sending it.
2. Run `npm run build` once, then `npm run dev:api` (the Worker, port 8787) and `npm run dev` (the site) in two terminals.

## 6. Short share links
- "Copy share link" saves the plan in the D1 database `isee-share` (table `links`) and copies `/s/<code>`. A link lasts a year from its last copy; a daily cron (03:17 UTC) deletes expired ones. If saving fails, people get the full link instead.
- Cap: at most `SHARE_DAILY_CAP` new links per rolling day (default 20000). Set it under Settings → Variables and Secrets to change it.
- Look up a code: `npx wrangler d1 execute isee-share --remote --command "SELECT * FROM links WHERE code='abcd1234'"`
- Delete one: `npx wrangler d1 execute isee-share --remote --command "DELETE FROM links WHERE code='abcd1234'"`
- New table changes go in `migrations/`; apply with `npx wrangler d1 migrations apply isee-share --remote`.

## 7. What's new card

Returning players see a small "What's new" card once, until they close it. First-time visitors don't. Anyone can open it again with "What's new" at the bottom of the page.

To announce something: edit the text in `src/ui/WhatsNew.tsx` and change `NEWS_ID` to today's date (add a letter for a second one on the same day, like `2026-12-19b`).

## 8. Safari smoke test

Checks the main steps in WebKit (Safari's engine) at iPhone size: import characters, build a team, put it on a stage, open a share link, text boxes big enough that Safari doesn't zoom in, and footer links clear of the Roster drawer. Run it after bigger changes, before pushing:

```bash
npm run test:safari
```

- It isn't part of `npm test` or `npm run build`, so deploys never run it. GitHub runs it after each push to `main` and on pull requests (`.github/workflows/check.yml`), but that only warns: the site publishes either way.
- First time on a PC, or after updating Playwright: `npx playwright install webkit`.
- When a test fails, a picture of the page is in `test-results/`.
- It doesn't try dragging, and WebKit on Windows is close to Safari but not the same: check big changes on a real iPhone too.
- The import data in `e2e/smoke.spec.ts` is made up. Never put a real HoYoLAB response there: the repo is public.
