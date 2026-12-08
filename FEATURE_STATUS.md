# Feature Status

Status after the 2026-12-08 development pass. Features are marked implemented
only when present in the repository and supported by the verification reported
in `DEVELOPMENT_LOG.md`.

| Area                                  | Status                  | Notes                                                                                                           |
| ------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| QR camera scanning                    | Implemented             | Native `BarcodeDetector` with worker fallback.                                                                  |
| QR image upload                       | Implemented             | Image size and pixel limits; decoded with jsQR.                                                                 |
| Seed sanitization                     | Implemented             | Payload caps, control-character handling, no automatic URL navigation.                                          |
| Deterministic generation              | Implemented             | SHA-256 seed and Mulberry32 generator.                                                                          |
| Solvability                           | Implemented             | BFS reachability; coins and exit remain reachable with hazards blocked.                                         |
| Difficulty                            | Implemented             | Beginner, Easy, Normal, Hard, Expert, Nightmare.                                                                |
| Campaign                              | Implemented             | 100 deterministic named levels, search, difficulty filter, completion bar, best-time and perfect-clear display. |
| Perfect clears                        | Implemented             | Requires all coins; persisted separately by campaign level or seed and difficulty.                              |
| Hazards                               | Implemented             | Patrol bombs, collision response, respawn, and invulnerability.                                                 |
| Daily seed                            | Implemented             | Stable UTC date seed; active seed does not change mid-level.                                                    |
| Best times                            | Implemented             | Locally stored per seed/difficulty or campaign level/difficulty.                                                |
| Audio                                 | Implemented             | Synthesized effects and mute control.                                                                           |
| Mobile controls                       | Implemented             | Touch D-pad and responsive layout.                                                                              |
| PWA and offline shell                 | Implemented             | Vite PWA plugin, app manifest, icons, generated service worker.                                                 |
| Reduced motion                        | Implemented             | CSS honors `prefers-reduced-motion` for transitions and animations.                                             |
| Share links and QR                    | Implemented             | Seed and difficulty share URL plus generated QR.                                                                |
| Input blur handling                   | Present in working tree | Clears held input and caps frame delta; change predated this pass.                                              |
| Automated verification                | Implemented             | TypeScript, Biome, Knip, and Vitest. 31 tests pass.                                                             |
| Lives mode                            | Not implemented         | Requires a selectable rules mode and life-state UI.                                                             |
| Bounce bombs and seekers              | Not implemented         | Current enemy model is deterministic patrol movement.                                                           |
| One-way tiles and timed doors         | Not implemented         | Generator and collision model currently use binary wall/floor tiles.                                            |
| Achievements and statistics dashboard | Not implemented         | No profile-level progress schema exists yet.                                                                    |
| Progress import/export                | Not implemented         | No versioned progress format or safe merge/replace flow exists yet.                                             |
| Scoring and local leaderboard         | Not implemented         | Only best completion times are stored.                                                                          |
| Additional biomes and boss levels     | Not implemented         | Four palettes; campaign levels use deterministic generation.                                                    |
| Level editor and ghost replay         | Not implemented         | No editor or recorded path persistence.                                                                         |
| Pause menu and onboarding             | Not implemented         | No pause state or first-run walkthrough.                                                                        |
| Browser/device QA                     | Not run                 | No interactive browser/device session was available.                                                            |
| Remote deployment                     | Successful              | Pushed to `main`; GitHub Pages run `48038306997` completed successfully.                                        |
