# Feature Status

Status for the active full-project upgrade. The goal remains in progress; this
inventory distinguishes implemented work from requirements still outstanding.

| Area                        | Status          | Notes                                                                                                                                           |
| --------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| QR camera scanning          | Implemented     | Native `BarcodeDetector` with worker fallback.                                                                                                  |
| QR image upload             | Implemented     | Pixel/file limits and jsQR decoding.                                                                                                            |
| Seed/URL security           | Implemented     | Payload validation, control cleanup, unsafe URL seeds rejected.                                                                                 |
| Deterministic generation    | Implemented     | SHA-256 seed, Mulberry32, BFS solvability and hazard-safe objectives.                                                                           |
| Difficulty                  | Implemented     | Beginner, Easy, Normal, Hard, Expert, Nightmare.                                                                                                |
| Campaign                    | Implemented     | 100 levels, search, difficulty filter, progress bar, clears, best times.                                                                        |
| Perfect clears              | Implemented     | Requires every coin and exit; stored by campaign/seed and difficulty.                                                                           |
| Hazards                     | Partial         | Deterministic patrol bombs, respawn and invulnerability; no seekers/bounce types.                                                               |
| Daily seed                  | Implemented     | Same UTC date seed; completion date and current/longest streak persist.                                                                         |
| Daily results               | Partial         | Daily completion, streak, best time and perfect status; no daily leaderboard.                                                                   |
| Achievements                | Implemented     | 12 threshold-based achievements with unlock announcements and review list.                                                                      |
| Statistics                  | Implemented     | Games, clears, perfects, coins, playtime, best time, streaks, biome and difficulty.                                                             |
| Progress backup             | Implemented     | Versioned JSON export/import, strict validation, confirmed merge/replace, rollback.                                                             |
| Best-time ranking           | Partial         | Local per-level/per-seed best times; no score ranking or leaderboard table.                                                                     |
| Mobile layout               | Implemented     | Responsive controls; 390px headless browser layout check had no horizontal overflow.                                                            |
| Keyboard controls           | Partial         | WASD/arrows and input blur clearing; pause/help/restart/mute shortcuts incomplete.                                                              |
| Reduced motion              | Implemented     | Styles honor `prefers-reduced-motion`.                                                                                                          |
| Screen-reader announcements | Partial         | Live HUD and achievement status; hazard/lives/pause announcements remain.                                                                       |
| PWA/offline shell           | Implemented     | Manifest, service worker and cached build assets.                                                                                               |
| Offline status/install      | Implemented     | Online/offline notice; install prompt after first clear with dismissal.                                                                         |
| Social preview/embed        | Implemented     | Open Graph/Twitter image; `?embed=1` retains game and touch controls.                                                                           |
| Campaign perfect status     | Implemented     | Completion and perfect-clear status persist separately from best times.                                                                         |
| Automated tests             | Implemented     | `npm run verify`; 42 Vitest tests across 6 files.                                                                                               |
| Browser smoke checks        | Partial         | Headless Chrome confirmed canvas, search/filter/no-results, mobile width and embed. Camera, offline transition and physical devices not tested. |
| One-way tiles/timed doors   | Not implemented | Generator still uses binary wall/floor tiles.                                                                                                   |
| Lives mode                  | Not implemented | Existing hazard behavior remains immediate respawn.                                                                                             |
| Additional biomes/bosses    | Not implemented | Four palettes; no hand-designed boss levels.                                                                                                    |
| QR visual underlay          | Not implemented | Original QR module overlay is absent.                                                                                                           |
| Pause menu/onboarding       | Not implemented | No scene pause menu or first-run walkthrough.                                                                                                   |
| Share-card result redesign  | Not implemented | Existing share flow creates a link QR, not a result card.                                                                                       |
| Level editor/ghost replay   | Not implemented | No custom level authoring or path playback.                                                                                                     |
| Sound packs/seasonal skins  | Not implemented | Synthesized audio and current palettes only.                                                                                                    |
| Async comparison            | Not implemented | No local result comparison/share workflow beyond seed links.                                                                                    |
| Remote deployment           | Successful      | Existing main branch deployment passed in run `48038649081`; milestone `a7fe935` deployed successfully in run `48044713943`.                                          |
