# Handoff

## Active objective

Finish the full QR-GAME upgrade requested in the deleted `CODEX_PROMPT.txt`.
The scope remains all of its gameplay, progression, visual, UI, accessibility,
PWA, test, documentation, and deployment requirements. Do not mark the goal
complete while any requirement remains unimplemented or unverified.

## Current repository state

- Project: `C:\Projects\QR_GAME`
- Branch: `main`
- Last confirmed live Pages deployment: `a7fe935` (Actions run `48044713943`).
  Doc commit `a309293` failed `Verify` (`biome check .` on `FEATURE_STATUS.md`)
  in run `48045035515`; fixed in the current milestone.
- Original safety archive: `%TEMP%\QR_GAME_backup_20261208-153037.zip`
- `CODEX_PROMPT.txt` was read and deleted as requested.
- Current milestone adds:
  - Optional 3-life mode (`?mode=lives`, pure `applyHazardHit`, game-over dialog,
    preserved unlimited-respawn default, and campaign false-clear guard).
  - Scene Pause menu, first-run How to Play onboarding modal, keyboard shortcuts
    (`P`/`Esc`, `R`, `M`, `H`/`?`), and live screen-reader announcements for
    hazard hits, lives remaining, and pause/resume.
  - Deterministic run scoring (`S`/`A`/`B`/`C` ranks) and top-25 local rankings
    with Daily filter, validated and merged inside JSON progress backup.

## Verification and browser evidence

- Latest `npm.cmd run verify`: passed (TypeScript, Biome, Knip, 48 tests across 7 files).
- Latest production `npm.cmd run build`: passed; main bundle 1,435.83 KB (398.32 KB
  gzip); PWA generated 16 precache entries.
- Headless Chrome CDP smoke checks passed with zero runtime exceptions:
  first-run onboarding display/dismissal, 390 CSS-pixel mobile viewport with no
  horizontal overflow, `?mode=lives` toggle and `Lives 3/3` HUD, Pause/Resume
  button and `P`/`Esc`/`M`/`H` keyboard shortcuts, Local Rankings section, and
  `?embed=1` layout.
- Camera capture, physical-device testing, and offline-transition checks remain unverified.

## Next actions

1. Continue remaining requirements from `FEATURE_STATUS.md`: bounce bombs and
   seekers, one-way tiles and timed doors, additional biomes and boss levels,
   animations, QR visual underlay, richer share cards, ghost replay, level
   editor, asynchronous result comparison, sound packs, seasonal skins, and
   camera/offline/device QA.

## Ready-to-paste continuation prompt for AGY / another coding AI

```text
Continue the active QR-GAME full-upgrade goal in C:\Projects\QR_GAME. The
original CODEX_PROMPT.txt was read and deleted; its complete scope remains the
authoritative request. Do not reduce the objective to the already completed
subset or mark the work done prematurely.

First inspect git status, current commits, source, FEATURE_STATUS.md,
DEVELOPMENT_LOG.md, this HANDOFF.md, and FINAL_PROJECT_REPORT.md. Preserve all
worktree changes and the existing GitHub repository/Pages deployment.

Already implemented and verified:
- QR camera/image scan, deterministic solvable levels, 6 difficulties,
  100-level campaign with search/filter, perfect clears, daily seed & streaks,
  12 achievements, profile stats, JSON export/import with rollback, offline/install
  notices, social preview, ?embed=1 mode.
- Optional 3-life mode (?mode=lives, game-over state, unlimited default),
  Pause menu, first-run onboarding/Help modal, keyboard shortcuts (P/Esc/R/M/H/?),
  screen-reader announcements for hazards/lives/pause, and scoring (S/A/B/C ranks)
  with top-25 local rankings and Daily filter (48 tests across 7 files).

Continue implementing the outstanding requirements from FEATURE_STATUS.md:
additional enemy types (seekers/bounce bombs), one-way tiles and timed doors,
additional biomes and curated boss levels, animations, richer share cards, QR
visual underlay, ghost replay, level editor, local asynchronous comparisons,
sound packs, seasonal skins, mobile/accessibility polish, and camera/offline/device
QA. Run npm.cmd run verify, npm.cmd run build, git diff --check, and non-force
push to main, verifying the GitHub Actions Pages workflow.
```
