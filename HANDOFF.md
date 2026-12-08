# Handoff

## Active objective

Finish the full QR-GAME upgrade requested in the deleted `CODEX_PROMPT.txt`.
The scope remains all of its gameplay, progression, visual, UI, accessibility,
PWA, test, documentation, and deployment requirements. Do not mark the goal
complete while any requirement remains unimplemented or unverified.

## Current repository state

- Project: `C:\Projects\QR_GAME`
- Branch: `main`; latest pushed commit: `293b93b`
- `origin/main` is at `293b93b` before this current local milestone is committed.
- Original safety archive: `%TEMP%\QR_GAME_backup_20261208-153037.zip`
- `CODEX_PROMPT.txt` was read and deleted as requested.
- Current local changes add profile statistics, 12 achievements, daily streaks,
  QR scan/coin tracking, validated JSON progress import/export, offline/install
  notices, Open Graph metadata, social preview asset, and embed mode. These
  changes are not yet committed or pushed.

## Verification and browser evidence

- Latest recorded `npm.cmd run verify`: passed, with 43 tests across 6 files.
- Latest recorded production build: passed; main bundle about 1.42 MB (394 KB
  gzip); PWA generated 16 precache entries.
- `git diff --check` passed before the last small blur-handler guard edit.
- Headless Chrome on a 390 CSS-pixel mobile viewport confirmed no horizontal
  overflow, rendered the Phaser canvas, found level 001 by name, filtered to the
  10 Nightmare campaign entries, and showed useful no-results feedback.
- Headless Chrome confirmed `?embed=1` renders the maze and touch D-pad without
  the title/scanner panel. No physical phone, camera permission, offline
  transition, or QR camera capture was tested.
- Chrome logged Windows crypto/password-store permission warnings in its own
  headless profile; these were not app errors. A shutdown trace led to a guard
  in the pre-existing input-blur handler; rerun verification after that edit.

## Next actions

1. Run `npm.cmd run verify`, `npm.cmd run build`, and `git diff --check` after
   the final local edits.
2. Review the local diff and refresh this handoff, `FEATURE_STATUS.md`,
   `DEVELOPMENT_LOG.md`, README, and `FINAL_PROJECT_REPORT.md` with actual
   outcomes.
3. Commit and push the current milestone to `origin/main`; confirm the Pages
   workflow status.
4. Continue the remaining core hazards/rules, pause/onboarding, richer visuals,
   scoring/leaderboards, and optional editor/ghost/social requirements. Keep
   marking only evidenced work as implemented.

## Ready-to-paste continuation prompt for AGY / another coding AI

```text
Continue the active QR-GAME full-upgrade goal in C:\Projects\QR_GAME. The
original CODEX_PROMPT.txt was read and deleted; its complete scope remains the
authoritative request. Do not reduce the objective to the already completed
subset or mark the work done prematurely.

First inspect git status, current commits, source, FEATURE_STATUS.md,
DEVELOPMENT_LOG.md, this HANDOFF.md, and FINAL_PROJECT_REPORT.md. Preserve all
worktree changes and the existing GitHub repository/Pages deployment.

Already present before recent work: Vite/TypeScript/Phaser QR scanner, QR image
upload, deterministic solvable levels, six difficulties, 100-level campaign,
daily seed, patrol bombs, local best times, PWA, share links, D-pad, and GitHub
Pages deployment.

Previously pushed: perfect-clear persistence and campaign browser search/filter,
progress bar, and reduced motion (commits 72c0bae, 48c3cb5, 293b93b).

Current local milestone (inspect and verify before relying on this list):
versioned local statistics and 12 achievements; daily completion streaks;
coin/QR scan tracking; confirmed merge/replace progress JSON export/import with
validation and rollback; stable daily-date tagging; install prompt after first
clear; online/offline state; Open Graph/social preview; ?embed=1 mode; mobile
and campaign browser smoke checks. Earlier evidence was 43 tests, successful
Vite/PWA build, and headless Chrome checks; a small input-blur guard was edited
after that run, so rerun all verification.

Continue implementing the outstanding requirements from the original scope:
additional enemy types, one-way/timed doors, optional lives, ranking/scoring,
additional biomes and boss levels, animations, pause/help/onboarding, keyboard
and mobile refinements, richer share cards, QR visual mode, architecture and
unit/browser test coverage, offline/install polish, accessibility, challenge
sharing, ghost replay, level editor, local asynchronous comparisons, sound
packs, seasonal skins, security/data reliability, README/report updates, full
verification, and a non-force push to the existing main branch.

Keep this handoff current whenever context or execution time is low. Record
what changed, exact test/build results, active commit/branch, deployment result,
unimplemented requirements, and the next concrete command. Do not claim browser,
mobile, offline, QR, or deployment success without direct evidence.
```
