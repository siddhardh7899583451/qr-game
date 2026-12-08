# QR to Level — Project Report (Active Upgrade)

## Original project assessment

The existing app is a Vite 8, TypeScript 7, Phaser 3 game. Before the current
upgrade, it already had QR camera/image input, deterministic maze generation,
solvability checks, six difficulty levels, 100 campaign seeds, daily seed
generation, patrol hazards, best times, share links, mobile controls, and a PWA
configured for GitHub Pages.

The worktree initially included an uncommitted `MainScene.ts` change and three
untracked progress files. They were preserved. A timestamped source/config
backup was created outside the repo at
`%TEMP%\QR_GAME_backup_20261208-153037.zip`.

## Implemented in pushed commits

- Perfect-clear detection and separate local persistence.
- Campaign search/filter, progress summary/bar, best times, and perfect markers.
- Reduced-motion CSS.
- These changes were pushed to `main`; the most recent deployed baseline at
  that point was `293b93b`, and Pages workflow `48038649081` succeeded.

## Latest verified milestone

- Optional 3-life mode (`?mode=lives` share links, pure `applyHazardHit` helper,
  game-over handling, and preserved unlimited-respawn default).
- Scene Pause menu, first-run How to Play onboarding modal, keyboard shortcuts
  (`P`/`Esc`, `R`, `M`, `H`/`?`), and live screen-reader announcements for hazard
  hits, lives remaining, and pause/resume.
- Run scoring (`S`/`A`/`B`/`C` ranks) and a top-25 local rankings leaderboard
  with a Daily filter, integrated with JSON progress export/import validation.
- Earlier pushed milestone (`a7fe935`): versioned local profile stats, 12
  achievements, daily UTC streak tracking, JSON backup/rollback, online/offline
  notice, install prompt, social preview image, and `?embed=1` presentation.

## Still outstanding from the full prompt

Bounce bombs and seekers; one-way tiles and timed doors; additional biome art
and curated boss levels; animated effects, QR visual underlay, and richer share
cards; ghost replay and level editor; asynchronous result comparison; sound
packs and seasonal skins; full physical-device/camera/offline QA. Details are
maintained in `FEATURE_STATUS.md` and the ready-to-paste AI prompt is in
`HANDOFF.md`. This goal remains active.

## Architecture and dependencies

The work extends `gameState`, `MainScene`, initial-level metadata, the campaign
browser, and the existing DOM scanner UI. New modules live in
`src/game/progress.ts`, `src/game/scoring.ts`, and `src/scanner/OverlayDialogs.ts`.
No dependency was added or removed.

## Verification and browser observations

- `npm.cmd run verify`: passed; TypeScript, Biome, Knip, and 48 tests across 7
  files.
- `npm.cmd run build`: passed; main JS 1,435.83 KB (398.32 KB gzip), PWA
  manifest/service worker generated, 16 precache entries.
- `git diff --check`: passed.
- Headless Chrome CDP smoke check confirmed first-run onboarding modal,
  390 CSS-pixel mobile viewport with no horizontal overflow, `?mode=lives` toggle
  and `Lives 3/3` HUD, Pause/Resume and keyboard shortcuts (`P`, `Esc`, `M`, `H`),
  Local Rankings UI, `?embed=1` layout, and zero runtime exceptions.
- No physical phone, camera scan, offline transition, or frame-rate benchmark
  was run. The large main bundle remains an optimization opportunity.

## Security review

Progress imports are limited to 1 MB, require schema version 1, validate each
app key and value, reject incompatible records, preserve unrelated localStorage
keys, and ask before merge/replace. Imported data is fully validated before
mutation; failed storage writes trigger a best-effort rollback and report if
rollback itself fails. No backend, tracking, credentials, or new dependency was
introduced. Existing QR sanitization and image limits remain in place.

## GitHub and deployment

- Repository: [siddhardh7899583451/qr-game](https://github.com/siddhardh7899583451/qr-game)
- Branch: `main`; latest feature milestone is `a7fe935`.
- GitHub Actions run `48044713943` completed build and Pages deployment
  successfully.
- Full upgrade remains active; see `FEATURE_STATUS.md` and `HANDOFF.md`.
- Existing workflow produced Node.js 20 deprecation notices for its current
  action versions; those notices did not fail the earlier deployment.
