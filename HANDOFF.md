# Handoff

## Current state

- Project directory: `C:\Projects\QR_GAME`
- Branch: `main`; starting revision: `ec5e31e`
- Remote: `origin` (GitHub URL is configured in the repository)
- Backup: `%TEMP%\QR_GAME_backup_20261208-153037.zip`
- Requested prompt file was read and deleted.
- This pass adds persistent perfect clears, campaign search/difficulty filter,
  campaign progress counts and markers, reduced-motion CSS, and helper tests.
- The pre-existing `MainScene.ts` worktree edit was preserved and retained.

## Verification

- `npm.cmd run verify` passed: TypeScript, Biome, Knip, and 31 tests across 5 files.
- Current production build passed; Vite emitted a ~1.40 MB main JS chunk
  (~389 KB gzip).
- `git diff --check` passed.
- Browser/mobile manual QA has not been run; no interactive browser/device
  session or Playwright setup is available in this repo.

## Next steps

1. Review `git diff`, especially the preserved initial `MainScene.ts` change.
2. Commit the reviewed changes; the fetched `origin/main` had no divergence.
3. Push to the existing remote and report the confirmed result. Check the
   GitHub Pages workflow when GitHub access is available.

## Remaining prompt work

Lives mode, additional enemy types, one-way/timed tiles, daily streaks,
achievements, statistics, progress import/export, scoring, richer biomes and
boss levels, pause/onboarding, level editing, ghost replay, and manual browser
QA remain unimplemented or unverified. See `FEATURE_STATUS.md` for details.
