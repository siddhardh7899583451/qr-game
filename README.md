# QR to Level

Turn a QR code or text seed into a deterministic, solvable maze. Scan with a
camera, upload a QR image, enter a custom seed, or play the daily challenge.

**Live demo:** https://siddhardh7899583451.github.io/qr-game/

![QR to Level](public/pwa-512.png)

## Highlights

- Camera QR scanning with native BarcodeDetector and jsQR worker fallback
- QR image upload and text-seed level generation
- SHA-256-based deterministic seeds and Mulberry32 procedural generation
- BFS solvability checks and hazard-safe route verification
- Six deterministic difficulty levels, from Beginner to Nightmare
- Daily challenges, preset seeds, coins, patrolling bomb hazards, a recognizable
  chomper player, and best-time storage
- A 100-level campaign with number/name search, difficulty filtering, and
  persistent completion and perfect-clear markers
- Perfect clears require collecting every coin before reaching the exit
- A local stats and achievements dashboard with daily streaks and difficulty
  breakdowns
- JSON progress backup/restore with schema validation and explicit merge or
  replace confirmation
- Shareable level URLs and share-card image generation
- Keyboard, touch, pause menu, first-run onboarding, and mobile PWA controls
- Optional 3-life mode (`?mode=lives`) alongside default unlimited respawns
- Run scoring (`S`/`A`/`B`/`C` ranks) and local top-25 rankings with Daily filter
- Reduced-motion support and accessible status announcements for HUD, hazards, lives, and pause
- Offline status, install prompt after a first clear, and `?embed=1` presentation
- Defensive payload limits, control-character sanitization, and no automatic URL navigation

## How It Works

1. A scanned or entered payload is limited to 2,953 bytes and sanitized.
2. The payload bytes are hashed with SHA-256.
3. The digest seeds a Mulberry32 generator.
4. The QR module matrix is converted into a maze.
5. The selected difficulty scales hazards; flood-fill and pathfinding verify
   that the exit and every coin remain reachable around hazards.

QR URLs are displayed as data only: they are never opened automatically.

## Controls

| Action             | Input                             |
| ------------------ | --------------------------------- |
| Move               | WASD or arrow keys                |
| Move on mobile     | On-screen directional buttons     |
| Pause / Resume     | `P` or `Esc` (or Pause button)    |
| Restart Level      | `R`                               |
| Mute / Unmute      | `M` (or Mute Audio button)        |
| Help / Onboarding  | `H` or `?` (or Help button)       |
| Start camera       | Scan Camera                       |
| Upload a code      | Upload QR Image                   |
| Generate from text | Enter a seed and select Play Seed |
| Daily level        | Play Today's Seed                 |

## Difficulty

Choose a difficulty before playing a seed. Changing it regenerates the current
seed, and shared level links preserve the selected difficulty. Share URLs use
the `seed` and `difficulty` query parameters, for example
`?seed=MOSS-TRAIL-01&difficulty=expert`. Unknown difficulty values safely use
Normal.

| Difficulty | Hazards                                    |
| ---------- | ------------------------------------------ |
| Beginner   | None                                       |
| Easy       | Half the Normal count                      |
| Normal     | Standard count                             |
| Hard       | Twice the Normal count                     |
| Expert     | Three times the Normal count, capped at 12 |
| Nightmare  | Four times the Normal count, capped at 16  |

Hazards patrol open corridors, and every generated level keeps the exit and all
coins reachable even when hazard tiles are treated as blocked. Best times are
stored separately per difficulty; existing pre-v1.1.0 Normal best times remain
available.

## Campaign / Default Levels

Play 100 built-in levels without scanning a code. Search campaign levels by
number or name, and filter the list by difficulty. Each entry shows completion,
best time, and a star for a perfect clear. Campaign completion and perfect-clear
records are stored locally per level and difficulty, separately from free-seed
and daily best times.

A perfect clear means collecting all coins in a level and then reaching its
exit. Reaching the exit without every coin still completes the level, but does
not earn the perfect-clear star. Open **Stats & Achievements** to review
completion counts, daily streaks, achievements, and JSON progress backup tools.
Imports are validated and require confirmation to merge or replace local data.

Add `?embed=1` to hide the title and level/scanner navigation while keeping the
active game and touch controls visible. The app shell and local progress remain
available when offline after the service worker has cached the site.

## Tech Stack

- TypeScript 7
- Vite 8
- Phaser 3
- jsQR
- QRCode
- Vitest
- Biome
- Knip
- GitHub Actions and GitHub Pages

## Development

Requirements: Node.js 22 or newer.

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite.

### Verification

```powershell
npm.cmd run verify
npm.cmd run build
```

`verify` runs strict TypeScript checking, Biome, Knip, and the complete Vitest suite.

## Deployment

Pushes to `main` run `.github/workflows/deploy.yml`, verify and build the project,
and deploy the `dist` directory with GitHub Pages.

The Vite base path is relative, so the PWA works from the GitHub Pages subdirectory.

## Repository Topics

`typescript`, `vite`, `phaser`, `qr-code`, `maze-game`, `game-development`,
`pwa`, `jsqr`, `procedural-generation`, `sha-256`, `github-pages`, `vitest`

## Security

See [SECURITY.md](SECURITY.md). Report vulnerabilities privately rather than
opening a public issue.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT License. See [LICENSE](LICENSE).
