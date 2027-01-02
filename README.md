# Isee's Odyssey Planner

A free, fan-made planner for **Isee's Odyssey** in Honkai: Star Rail. Pick your 24 characters, assign teams to the 12 stages along your route, and the site checks the period's rules as you go: bans, Fairwind and trial exceptions, the friend pick, and the limit of 2 uses per character. Share your plan as a link, an image or plain text.

There are no accounts: your characters and plans are saved in this browser. The server only keeps the share links you copy and the feedback you send.

## Features

- **My characters:** tick the characters you own, or import them (with Eidolons and light cones) from your HoYoLAB Battle Chronicle or a scanner file (reliquary-archiver, Kel-Z's HSR Scanner). The import is read in your browser and nothing is uploaded.
- **Roster:** build your 24. Banned characters are greyed out with the reason. Trials and the friend pick count toward the 24.
- **Light cones:** a small picture in a character's corner shows their light cone and Superimposition. Tap it (or the "+" when there is none) in a team or in My characters to change the light cone or Eidolon. Your light cones are used in all your plans; the friend's and trial characters' are saved with the plan.
- **Extras:** an optional row of 8 more characters under the teams, for up to 32. The game hasn't confirmed this, so you can remove the row. On Stages, an extra can replace a character in a stage's team, and only that stage changes.
- **Stages:** a route map plus stage cards. Tap a stage to choose its team, or drag a team onto it. Drag a character onto one on another stage to swap just those two. Choose the route at the stage 7 fork. A status line shows filled stages, empty slots, unused picks and rule problems.
- **Overview:** a tier-list style summary. Copy it as an image, save it as a PNG, or copy a share link. **Copy as text** gives your teams, stages and notes as plain text, for a chat or an AI.
- **Custom:** choose it in the period menu to set your own bans (up to one element and one path), pick the enemy of any stage, and choose the Trial, Fortune and Fairwind characters (as many of each as the real period has). The enemy list only has enemies that have already run in an endgame mode, never leaked ones; for anything else, use "?" and type a name. Your Custom plan is saved apart from the real one, and you can share it the same way.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run test:safari   # smoke test in Safari's engine at iPhone size (UPDATING.md section 8)
npm run build      # tests + type-check + production build into dist/
npm run data:characters   # refresh characters, light cones + icons from StarRailRes
npm run data:enemies      # list new endgame enemies missing from Custom (UPDATING.md section 3)
```

Stack: Vite, React, TypeScript, dnd-kit, lz-string, html-to-image, Vitest. The game rules are pure functions in `src/rules/`, driven by JSON in `src/data/`.

To update a period or add a character, see [UPDATING.md](UPDATING.md).

## Credits

- Character and light cone data and icons: [Mar-7th/StarRailRes](https://github.com/Mar-7th/StarRailRes).
- Enemy pictures: [Honkai: Star Rail Wiki](https://honkai-star-rail.fandom.com/) (Fandom), cropped and resized.
- Mode rules: [HoYoLAB Developer Radio](https://www.hoyolab.com/article/47788144). They were still in development when this was written.
- Made by [ihsr](https://www.youtube.com/@ihsr-q5r).

Unofficial fan tool. Not affiliated with HoYoverse. Game assets © HoYoverse.
