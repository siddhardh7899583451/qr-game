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

## Current verified local milestone (not yet pushed)

- Versioned local profile stats for attempts, clears, perfect clears, playtime,
  coins, best time, difficulty, biome, campaign IDs, daily dates, and QR scans.
- Twelve condition-based achievements, including first clear/perfect, 10/50
  clears, all 100 campaign levels, Nightmare thresholds, daily streaks, coin
  and valid QR scan thresholds. Unlock notifications and a review list are in
  the UI. Imported achievement claims must be supported by the imported stats.
- Daily completion and UTC streak tracking, daily seed status, and stable date
  tagging across initial URLs and difficulty changes.
- Versioned JSON progress export/import with size/schema/key/value validation,
  explicit merge/replace confirmation, and rollback if storage writes fail.
- Online/offline notice, install prompt after a first clear with dismissal,
  Open Graph/Twitter preview image, and `?embed=1` presentation.
- Focused progress and daily tests; README, feature status, development log, and
  handoff have been updated.

## Still outstanding from the full prompt

Lives mode; bounce bombs and seekers; one-way tiles and timed doors; scoring and
leaderboards; additional biome art and curated boss levels; animated effects,
QR visual underlay, richer share cards, pause/help/onboarding, and additional
keyboard/mobile refinements; screen-reader announcements for every listed
event; ghost replay and level editor; asynchronous result comparison; sound
packs and seasonal skins; full physical-device/camera/offline QA. Details are
maintained in `FEATURE_STATUS.md` and the ready-to-paste AI prompt is in
`HANDOFF.md`. This goal remains active.

## Architecture and dependencies

The work extends `gameState`, `MainScene`, initial-level metadata, the campaign
browser, and the existing DOM scanner UI. New profile logic lives in
`src/game/progress.ts`. No dependency was added or removed. The current local
milestone modifies `README.md`, `FEATURE_STATUS.md`, `HANDOFF.md`,
`DEVELOPMENT_LOG.md`, `FINAL_PROJECT_REPORT.md`, `index.html`, `src/game/`,
`src/generator/levelGenerator.ts`, `src/main.ts`, `src/scanner/`, `src/style.css`,
and tests; it adds `public/social-preview.png`, `src/game/progress.ts`, and
`tests/progress.test.ts`.

## Verification and browser observations

- `npm.cmd run verify`: passed; TypeScript, Biome, Knip, and 43 tests across 6
  files.
- `npm.cmd run build`: passed; main JS 1,420.20 KB (394.52 KB gzip), PWA
  manifest/service worker generated, 16 precache entries.
- `git diff --check`: passed.
- Headless Chrome at a 390 CSS-pixel mobile viewport showed no horizontal
  overflow, a Phaser canvas, working campaign search, 10 Nightmare results,
  and useful no-match feedback. `?embed=1` showed the game and D-pad without
  scanner/title UI.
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
- Branch: `main`; the current uncommitted milestone follows pushed commit
  `293b93b`.
- Last confirmed push/deployment: `293b93b`; GitHub Actions run `48038649081`
  completed build and Pages deployment successfully.
- Current local milestone commit/push/deployment: pending.
- Existing workflow produced Node.js 20 deprecation notices for its current
  action versions; those notices did not fail the earlier deployment.
