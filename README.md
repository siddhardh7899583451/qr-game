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
- Shareable level URLs and share-card image generation
- Keyboard, touch, and mobile PWA controls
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
| Start camera       | Scan Camera                       |
| Upload a code      | Upload QR Image                   |
| Generate from text | Enter a seed and select Play Seed |
| Daily level        | Play Daily                        |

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

Play 100 built-in levels without scanning a code. Open **Default Levels** in
the scanner panel to browse the campaign from Easy through Nightmare; each
entry shows its completion state and best time. Campaign progress is stored
locally per level and difficulty, separately from free-seed and daily times.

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
