# Development Log

## 2026-12-08

- Read and removed the requested `CODEX_PROMPT.txt` after reading it. It
  described a full game, QA, documentation, and GitHub deployment upgrade.
- Project: Vite 8, TypeScript 7, Phaser 3, jsQR, QRCode, Vitest, Biome, Knip,
  and GitHub Pages. The 100-level campaign, daily seed, QR scanner, PWA, and
  deterministic solvable generator were already present.
- Branch is `main`, at starting commit `ec5e31e`; `origin` is the existing
  GitHub repository configured in Git. Starting status included a modification
  to `src/game/MainScene.ts` and untracked project notes. They were preserved.
- Created a source/config backup outside the repository at
  `%TEMP%\QR_GAME_backup_20261208-153037.zip` before editing.
- Added separate local persistence for perfect clears. A perfect clear requires
  collecting all generated coins and reaching the goal; the result is shown in
  the HUD/completion dialog and campaign browser.
- Improved the campaign browser with seed-level search, difficulty filtering,
  completion/perfect-clear totals, and per-level perfect markers.
- Added reduced-motion CSS rules and tests for perfect-clear storage isolation.
- The existing working-tree change in `MainScene.ts` clears held inputs on blur
  or hidden-tab transitions and caps large frame deltas. It was present before
  this pass and has been retained.
- Final verification passed: `npm.cmd run verify` (TypeScript, Biome, Knip,
  31 tests across 5 files), `npm.cmd run build`, and `git diff --check`. A
  transient Markdown alignment issue found during the first verification run
  was corrected before this final pass.
- Browser/device QA has not been run. No Playwright dependency or browser test
  workflow is configured in this repository.
- Fetched `origin`; `origin/main` was aligned with `main` before the local
  changes. Feature changes were committed as `72c0bae`, with report updates in
  `48c3cb5`.
- Pushed to the existing `origin/main`; GitHub Actions run `48038306997`
  completed its verification/build and GitHub Pages deploy jobs successfully.
- GitHub's run output includes Node.js 20 deprecation notices for existing
  workflow action versions; these were warnings and deployment succeeded.

## Continued work on the active upgrade

- Added versioned profile persistence for game attempts, elapsed playtime, coin
  pickups, completed levels, perfect clears, difficulty/biome counts, daily UTC
  completion dates, QR scans, and achievement unlocks.
- Implemented 12 achievements with condition checks, including campaign 100,
  daily streaks, Nightmare clears, coin and QR scan thresholds. Imported
  achievement claims are rejected unless profile statistics satisfy them.
- Added stats/achievement review UI, today's challenge completion state, and
  JSON export/import. Imports validate schema, allowed keys, bounds, and values;
  merge/replace requires confirmation and failed writes trigger rollback.
- Preserved the active daily date through initial URLs, daily selection, and
  difficulty regeneration. Recorded playtime incrementally and on clear/scene
  shutdown; coin totals are recorded at each actual pickup.
- Added online/offline feedback, a dismissible PWA install prompt after a clear,
  social preview metadata/image, and `?embed=1` layout.
- Added progress/import, achievement threshold, streak, campaign-level key,
  and daily-tag tests. `npm.cmd run verify` passed with 43 tests across 6 files;
  production build passed (main JS 1,420.20 KB, 394.52 KB gzip; 16 PWA precache
  entries); `git diff --check` passed.
- Headless Chrome mobile emulation (390 CSS px) reported a 390 px document
  width, a rendered Phaser canvas, successful “Moss Trail” search, 10 Nightmare
  results, and visible no-results feedback. Embed mode rendered the game canvas
  and touch D-pad without scanner/title UI. This does not verify a physical
  device, camera capture, or offline transition.
- User requested a ready-to-paste AI continuation prompt; it is in `HANDOFF.md`.
- This milestone was committed as `a7fe935` and deployed successfully in run `48044713943`.
  `main`/`origin/main` match at `a7fe935`; continue implementing and push
  inspect Pages workflow before treating this milestone as deployed.

## Continued work after `a309293`

- Inspected GitHub Actions run `48045035515` for doc commit `a309293`: it failed
  on `npm run verify` (`biome check .`) due to trailing table padding in
  `FEATURE_STATUS.md`. Fixed formatting across the workspace.
- Completed optional 3-life mode (`src/game/gameState.ts`, `src/game/MainScene.ts`,
  `src/game/initialLevel.ts`, `src/scanner/CompletionDialog.ts`,
  `src/scanner/ScannerOverlay.ts`, `src/style.css`): opt-in toggle, `?mode=lives`
  share link parameter, pure `applyHazardHit` helper, game-over state with
  playtime persistence, immediate HUD/announcer updates, and guard preventing
  failed runs from marking campaign levels completed. Unlimited-respawn default
  remains preserved.
- Added Pause menu and first-run How to Play onboarding (`src/scanner/OverlayDialogs.ts`),
  global keyboard shortcuts (`P`/`Esc`, `R`, `M`, `H`/`?` guarded while typing in
  form fields), and discrete screen-reader live announcements for hazard hits,
  lives remaining, and pause/resume.
- Added deterministic level scoring and `S`/`A`/`B`/`C` rank calculation plus a
  validated top-25 local rankings leaderboard with a Today's Daily Challenge
  filter (`src/game/scoring.ts`), integrated into `Stats & Achievements` and
  JSON progress backup export/import (`src/game/progress.ts`).
- Verification passed: `npm.cmd run verify` (TypeScript, Biome, Knip, and 48
  Vitest tests across 7 files), `npm.cmd run build` (16 PWA precache entries),
  and headless Chrome CDP smoke checks covering first-run onboarding, 390px
  mobile layout without overflow, `?mode=lives`, pause/help/keyboard shortcuts,
  rankings heading, `?embed=1`, and zero uncaught page exceptions. Camera,
  physical device, and offline-transition checks remain unverified.
