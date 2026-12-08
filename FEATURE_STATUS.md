# Feature Status

Status for the active full-project upgrade. The goal remains in progress; this
inventory distinguishes implemented work from requirements still outstanding.

| Area                        | Status          | Notes                                                                                                                                                              |
| --------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| QR camera scanning          | Implemented     | Native `BarcodeDetector` with worker fallback.                                                                                                                     |
| QR image upload             | Implemented     | Pixel/file limits and jsQR decoding.                                                                                                                               |
| Seed/URL security           | Implemented     | Payload validation, control cleanup, unsafe URL seeds rejected.                                                                                                    |
| Deterministic generation    | Implemented     | SHA-256 seed, Mulberry32, BFS solvability and hazard-safe objectives.                                                                                              |
| Difficulty                  | Implemented     | Beginner, Easy, Normal, Hard, Expert, Nightmare.                                                                                                                   |
| Campaign                    | Implemented     | 100 levels, search, difficulty filter, progress bar, clears, best times.                                                                                           |
| Perfect clears              | Implemented     | Requires every coin and exit; stored by campaign/seed and difficulty.                                                                                              |
| Hazards                     | Partial         | Deterministic patrol bombs, respawn and invulnerability; no seekers/bounce types.                                                                                  |
| Daily seed                  | Implemented     | Same UTC date seed; completion date and current/longest streak persist.                                                                                            |
| Daily results               | Partial         | Daily completion, streak, best time, perfect status, and local daily ranking filter; no remote multi-user leaderboard.                                             |
| Achievements                | Implemented     | 12 threshold-based achievements with unlock announcements and review list.                                                                                         |
| Statistics                  | Implemented     | Games, clears, perfects, coins, playtime, best time, streaks, biome and difficulty.                                                                                |
| Progress backup             | Implemented     | Versioned JSON export/import, strict validation, confirmed merge/replace, rollback.                                                                                |
| Scoring & local rankings    | Implemented     | Score and S/A/B/C rank calculation, top-25 local rankings table with Daily filter, and JSON backup support; no remote server leaderboard.                          |
| Mobile layout               | Implemented     | Responsive controls; 390px headless browser layout check had no horizontal overflow.                                                                               |
| Keyboard controls           | Implemented     | WASD/arrows, input blur clearing, and `P`/`Esc` (pause), `R` (restart), `M` (mute), `H`/`?` (help) shortcuts.                                                      |
| Reduced motion              | Implemented     | Styles honor `prefers-reduced-motion`.                                                                                                                             |
| Screen-reader announcements | Implemented     | Live HUD, achievement status, and live announcements for hazard hits, lives remaining, and pause/resume.                                                           |
| PWA/offline shell           | Implemented     | Manifest, service worker and cached build assets.                                                                                                                  |
| Offline status/install      | Implemented     | Online/offline notice; install prompt after first clear with dismissal.                                                                                            |
| Social preview/embed        | Implemented     | Open Graph/Twitter image; `?embed=1` retains game and touch controls.                                                                                              |
| Campaign perfect status     | Implemented     | Completion and perfect-clear status persist separately from best times.                                                                                            |
| Automated tests             | Implemented     | `npm run verify`; 48 Vitest tests across 7 files.                                                                                                                  |
| Browser smoke checks        | Partial         | Headless Chrome confirmed canvas, onboarding, 390px layout, `?mode=lives`, pause/help/shortcuts, rankings UI, and embed. Camera/offline/physical phone untested.   |
| One-way tiles/timed doors   | Not implemented | Generator still uses binary wall/floor tiles.                                                                                                                      |
| Lives mode                  | Implemented     | Opt-in 3-life mode (`?mode=lives` in share links), hazard life decrements, game-over state, and preserved unlimited-respawn default.                               |
| Additional biomes/bosses    | Not implemented | Four palettes; no hand-designed boss levels.                                                                                                                       |
| QR visual underlay          | Not implemented | Original QR module overlay is absent.                                                                                                                              |
| Pause menu/onboarding       | Implemented     | Scene Pause menu, first-run How to Play onboarding modal, and HUD Pause/Help controls.                                                                             |
| Share-card result redesign  | Not implemented | Existing share flow creates a link QR, not a result card.                                                                                                          |
| Level editor/ghost replay   | Not implemented | No custom level authoring or path playback.                                                                                                                        |
| Sound packs/seasonal skins  | Not implemented | Synthesized audio and current palettes only.                                                                                                                       |
| Async comparison            | Not implemented | No local result comparison/share workflow beyond seed links.                                                                                                       |
| Remote deployment           | Pending push    | Milestone `a7fe935` deployed in run `48044713943`; doc commit `a309293` failed Biome formatting in run `48045035515`; current updates ready to push and re-verify. |
