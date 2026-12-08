import type { Difficulty } from "../generator/levelGenerator";
import type { GridPosition } from "../generator/solvability";

export const HAZARD_INVULNERABILITY_MS = 1_200;
export const DEFAULT_LIVES = 3;

export type HazardRespawnState = {
	spawn: GridPosition;
	invulnerabilityMs: number;
};

export type HazardHitOutcome = {
	livesRemaining: number | undefined;
	failed: boolean;
};

export function applyHazardHit(
	livesRemaining: number | undefined,
): HazardHitOutcome {
	if (livesRemaining === undefined) {
		return { livesRemaining: undefined, failed: false };
	}
	const nextLives = Math.max(0, livesRemaining - 1);
	return {
		livesRemaining: nextLives,
		failed: nextLives === 0,
	};
}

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

export function getPerfectClearStorageKey(
	hashHex: string,
	difficulty: Difficulty,
	campaignLevelId?: string,
): string {
	return campaignLevelId === undefined
		? `qr-game-perfect-${hashHex}-${difficulty}`
		: `qr-game-perfect-level-${campaignLevelId}-${difficulty}`;
}

export function readPerfectClear(
	storage: Pick<Storage, "getItem">,
	hashHex: string,
	difficulty: Difficulty,
	campaignLevelId?: string,
): boolean {
	return (
		storage.getItem(
			getPerfectClearStorageKey(hashHex, difficulty, campaignLevelId),
		) === "true"
	);
}

export function savePerfectClear(
	storage: Pick<Storage, "getItem" | "setItem">,
	hashHex: string,
	difficulty: Difficulty,
	campaignLevelId?: string,
): void {
	const key = getPerfectClearStorageKey(hashHex, difficulty, campaignLevelId);
	if (storage.getItem(key) !== "true") {
		storage.setItem(key, "true");
	}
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
