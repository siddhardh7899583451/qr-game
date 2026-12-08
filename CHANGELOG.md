# Changelog

## v1.2.0 - 2026-12-08

- Player is now a directional yellow chomper.
- Hazards are animated bombs that patrol open corridors.
- Guaranteed reachable path to every coin and the exit (full score always possible).

- Added a curated 100-level campaign spanning Easy, Normal, Hard, Expert, and
  Nightmare difficulty, with solvability checks for every fixed seed.
- Added Nightmare difficulty with a four-times hazard multiplier and a
  16-hazard cap.
- Added an accessible campaign browser with per-level, per-difficulty best
  times and completion status.

## v1.1.0 - 2026-12-08

- Added Beginner, Easy, Normal, Hard, and Expert difficulty levels.
- Preserved difficulty in shared level URLs and tracked best times per tier.
- Kept existing Normal best times available when migrating to tier-specific keys.

## v1.0.0 - 2026-12-08

- Initial release of deterministic QR-to-maze generation and gameplay.
- Added QR scanning, seed-based levels, daily challenges, and mobile controls.
- Verified generated routes with flood-fill and pathfinding.
