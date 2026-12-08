# Copilot Project Rules

- Use strict TypeScript for all source and test code. Keep `"strict": true`, `"noUncheckedIndexedAccess": true`, no `any`, no `eval()`, no `innerHTML`, and no `window.open()`.
- Treat every scanned QR string as untrusted bytes. Cap payloads at 2,953 bytes. Hash bytes with `crypto.subtle.digest("SHA-256", bytes)`. Never auto-navigate to QR URLs.
- Never use `Math.random()` in level generation. Use `mulberry32` seeded from the SHA-256 digest and verify solvability with BFS flood-fill.
- The camera `<video>` element must include `playsinline muted autoplay`. Run `jsQR` inside a Web Worker fallback.
- Every change must pass `npm.cmd run verify`, including `tsc --noEmit`, `biome check`, `knip`, and `vitest run`.
