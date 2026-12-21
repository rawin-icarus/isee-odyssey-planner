# Light Cones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** show and edit each character's light cone, filled in by import, carried by links.
**Architecture:** your light cones are a separate saved map (character id → light cone), next to the owned list. Friend and trial light cones live in the plan. One function decides which one a placed character shows.
**Tech Stack:** existing (React, Vitest, lz-string). No new dependency.
**Spec:** `docs/superpowers/specs/2026-12-22-light-cones-design.md`

## Global Constraints
- Old saved data and old links must load unchanged. A shared plan never writes your light cones.
- A file with no recognised light cone at all leaves yours alone.
- Never a scrolling box inside the page.

## Review Focus
- A HoYoLAB response whose `equip` is missing or empty for everyone: light cones untouched, not wiped.
- A light cone id this site doesn't know (newer link): shown as none, no crash.
- Tapping or pressing the picker must not remove the character or start a drag.
- A Finality character (no light cones yet): the picker opens on another path, not empty.
- Switching a trial to Mine when the roster is full and trials don't count: refused with a message.

### Task 1: Data
Files: `scripts/build-characters.ts`, `src/data/lightcones.json` (generated), `src/data/lightcones.ts`, test `src/data/lightcones.test.ts`, `UPDATING.md`.
Produces: `LightCone { id; name; rarity: 3|4|5; path: Path }`, `lightCones: Map<string, LightCone>`, `conesOfPath(path): LightCone[]` (5★ first, newest first), `coneIcon(id): string`.
- [ ] Test order, path mapping and that every light cone has a picture; fail; build; pass; commit.

### Task 2: Model, saving, import, links
Files: `src/plan/cones.ts` (new), `storage.ts`, `plan.ts`, `aliases.ts`, `share.ts`, `charsLink.ts`, `src/import/*`, and their tests.
Produces: `Cone { id; s }`, `ConeMap = Record<string, Cone>`, `readCones`, `packCones`, `unpackCones`, `mergeCones(prev, incoming | undefined, fileIds)`, `renameCones`, `sameCone`; `loadCones/saveCones`; `Plan.cones`; actions `setPlanCone { charId, cone }` and `setTrialCopy { charId, own }`; `canUseOwnCopy(...)`: Result; `cones?` on import and link results; `encodePlan(plan, owned, cones?)`.
- [ ] Tests for every rule under Saving, Import and Links in the spec; fail; build; pass; commit.

### Task 3: Screens
Files: `Portrait.tsx`, `roster/ConePicker.tsx` (new), `roster/useMenu.ts` (shared with `PathMenu`), `TeamBoxes.tsx`, `RosterTab.tsx`, `OverviewTab.tsx`, `ImportBox.tsx`, `CharsOffer.tsx`, `MyCharacters.tsx`, `App.tsx`, `usePlanner.ts`, `eidolon.ts` (`coneFor`), `WhatsNew.tsx`, `app.css`, and their tests.
- [ ] Tests for the picker, owned trials, hidden team number, shared plan isolation and changed-light-cone question; fail; build; pass; commit.

### Task 4: Check
- [ ] `npm run lint`, tests, `tsc -b`, `vite build`. Browser at PC and phone width, including the Overview image.
- [ ] Before release: one real HoYoLAB import by the owner.
