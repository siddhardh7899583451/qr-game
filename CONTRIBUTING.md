# Contributing

## Setup

Requirements: Node.js 22 or newer.

```powershell
npm.cmd install
npm.cmd run dev
```

## Before Submitting

Run the complete verification suite:

```powershell
npm.cmd run verify
npm.cmd run build
```

For behavior changes, add a focused Vitest test covering the changed edge case.
Keep source and test code in strict TypeScript. Do not introduce `Math.random`,
unsafe HTML sinks, unrestricted URL navigation, or payload sizes above the QR limit.

## Pull Requests

- Keep changes focused and explain the user-visible behavior.
- Include screenshots or a short recording for UI changes.
- Update the README when setup, controls, or project behavior changes.
