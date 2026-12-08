# Handoff

## Current state

- Project directory: `C:\Projects\QR_GAME`
- Branch: `main`; feature commit: `72c0bae`; report commit: `48c3cb5`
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

The reviewed commits were pushed to `origin/main`. GitHub Actions run
`48038306997` completed verification, build, and Pages deployment successfully.
Continue the remaining systems listed below if additional development is
requested. The GitHub workflow reported Node.js 20 deprecation notices for
existing action versions; they did not affect this deployment.

## Remaining prompt work

Lives mode, additional enemy types, one-way/timed tiles, daily streaks,
achievements, statistics, progress import/export, scoring, richer biomes and
boss levels, pause/onboarding, level editing, ghost replay, and manual browser
QA remain unimplemented or unverified. See `FEATURE_STATUS.md` for details.
