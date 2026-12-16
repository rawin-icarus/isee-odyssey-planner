# Updating the planner

Each challenge period (about every 6 weeks) needs one new JSON file. Pushing it to GitHub redeploys the site.

## 1. Add a new period

1. Copy `src/data/periods/p1.json` to a new file, for example `src/data/periods/p2.json`.
2. Edit these fields:
   - `id`: the same as the file name (`"p2"`).
   - `name`: what the dropdown shows (`"Period 2"`).
   - `status`: `"preview"` until you've confirmed the rules in-game, then `"live"`.
   - `start` / `end`: the dates as `"2027-03-25"`, or `null` if unknown. The site opens the period whose dates include today, otherwise the next upcoming one, otherwise the newest undated one.
   - `bannedElements`: any of `Physical`, `Fire`, `Ice`, `Lightning`, `Wind`, `Quantum`, `Imaginary`.
   - `bannedPaths`: any of `Destruction`, `The Hunt`, `Erudition`, `Harmony`, `Nihility`, `Preservation`, `Abundance`, `Remembrance`, `Elation`.
   - `trials`, `fortune`, `fairwind`: lists of **character IDs**. Find an ID by searching the name in `src/data/characters.json`.
   - `rules`: the three yes/no switches (trials count toward the roster, the friend counts toward the roster, the friend obeys the bans).
   - `difficulties["4"].stages`: each stage's `type` (`normal`, `elite` or `boss`) and `enemy`. Stages that share a `routeGroup` are a fork: players play one of them.
3. Run `npm test`. It checks every period file: unknown character IDs, a missing `rules` or `difficulties["4"]`, duplicate stage IDs, and forks with only one stage. The deploy build runs the same tests, so a broken file can't go live.
4. Check it with `npm run dev`, then commit and push.

## 2. Add a new character

1. Run `npm run data:characters`. It refreshes `src/data/characters.json` and downloads any new icons from StarRailRes.
2. If the character still isn't there (StarRailRes hasn't added them yet), add an entry to `src/data/characters.manual.json`:
   ```json
   [
     { "id": "1601", "name": "New Character", "rarity": 5, "element": "Ice", "path": "Harmony", "icon": "/icons/characters/1601.png" }
   ]
   ```
   Then save a square PNG at `public/icons/characters/1601.png`. Use the same ID the game uses: it's the `id` in the HoYoLAB `avatar/info` response, and the import matches characters by it.
3. Manual entries replace generated ones with the same ID, so you can delete a manual entry once StarRailRes catches up.

## 3. Enemy icons and weaknesses

- Put enemy PNGs in `public/enemies/` (for example `argenti.png`) and set `"enemy": { "name": "Argenti", "icon": "argenti.png" }` in the period file.
- Add `"weaknesses": ["Fire", "Ice"]` only after confirming them in-game. If it's left out, the card simply hides the weakness row.

## 4. Publishing

Push to the `main` branch on GitHub. Cloudflare Pages builds the site (`npm run build`, output `dist/`) and publishes it in about a minute.
