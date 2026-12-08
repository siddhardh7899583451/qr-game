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
