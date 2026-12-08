import type { GridPosition } from "../generator/solvability";

export const HAZARD_INVULNERABILITY_MS = 1_200;

export type HazardRespawnState = {
	spawn: GridPosition;
	invulnerabilityMs: number;
};

export function createDailyChallengeSeed(date = new Date()): string {
	return `QR-GAME-DAILY-${date.toISOString().slice(0, 10)}`;
}

export function createHazardRespawnState(
	spawn: GridPosition,
): HazardRespawnState {
	return {
		spawn: { row: spawn.row, col: spawn.col },
		invulnerabilityMs: HAZARD_INVULNERABILITY_MS,
	};
}
