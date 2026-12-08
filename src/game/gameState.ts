import type { Difficulty } from "../generator/levelGenerator";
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

export function getBestTimeStorageKey(
	hashHex: string,
	difficulty: Difficulty,
	campaignLevelId?: string,
): string {
	if (campaignLevelId !== undefined) {
		return `qr-game-best-level-${campaignLevelId}-${difficulty}`;
	}
	return `qr-game-best-${hashHex}-${difficulty}`;
}

export function readBestTimeSeconds(
	storage: Pick<Storage, "getItem">,
	hashHex: string,
	difficulty: Difficulty,
	campaignLevelId?: string,
): number | undefined {
	const tierValue = storage.getItem(
		getBestTimeStorageKey(hashHex, difficulty, campaignLevelId),
	);
	const saved =
		tierValue ??
		(campaignLevelId === undefined && difficulty === "normal"
			? storage.getItem(`qr-game-best-${hashHex}`)
			: null);
	if (saved === null) {
		return undefined;
	}
	const seconds = Number(saved);
	return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}
