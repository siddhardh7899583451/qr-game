import { DIFFICULTIES, type Difficulty } from "../generator/levelGenerator";

export const RANKINGS_STORAGE_KEY = "qr-game-rankings-v1";
export const MAX_RANKING_ENTRIES = 25;

export type RankGrade = "S" | "A" | "B" | "C";

export type ScoreInput = {
	difficulty: Difficulty;
	elapsedSeconds: number;
	coinsCollected: number;
	coinTotal: number;
	moves: number;
	perfectClear: boolean;
	livesMode?: boolean;
	livesRemaining?: number;
};

export type LevelScoreResult = {
	score: number;
	rank: RankGrade;
};

export type LeaderboardEntry = {
	id: string;
	label: string;
	difficulty: Difficulty;
	score: number;
	rank: RankGrade;
	elapsedSeconds: number;
	perfectClear: boolean;
	livesMode: boolean;
	recordedAt: string;
	dailyDate?: string;
};

const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {
	beginner: 0.75,
	easy: 0.9,
	normal: 1.0,
	hard: 1.25,
	expert: 1.5,
	nightmare: 2.0,
};

export function calculateLevelScore(input: ScoreInput): LevelScoreResult {
	const elapsed = Math.max(
		0,
		Number.isFinite(input.elapsedSeconds) ? input.elapsedSeconds : 0,
	);
	const coinTotal = Math.max(0, Math.floor(input.coinTotal));
	const coinsCollected = Math.min(
		coinTotal,
		Math.max(0, Math.floor(input.coinsCollected)),
	);
	const moves = Math.max(0, Math.floor(input.moves));
	const base = 1_000;
	const coinBonus = coinsCollected * 150;
	const perfectBonus = input.perfectClear ? 500 : 0;
	const speedBonus = Math.max(0, Math.round(600 - elapsed * 10));
	const efficiencyBonus = Math.max(0, Math.round(300 - moves * 4));
	const livesBonus =
		input.livesMode && input.livesRemaining !== undefined
			? Math.max(0, input.livesRemaining) * 200 + 250
			: 0;
	const rawScore =
		base + coinBonus + perfectBonus + speedBonus + efficiencyBonus + livesBonus;
	const multiplier = DIFFICULTY_MULTIPLIER[input.difficulty];
	const score = Math.round(rawScore * multiplier);

	const maxReferenceRaw = 1_000 + coinTotal * 150 + 500 + 600 + 300;
	const ratio =
		maxReferenceRaw > 0
			? (base + coinBonus + perfectBonus + speedBonus + efficiencyBonus) /
				maxReferenceRaw
			: 0;
	let rank: RankGrade = "C";
	if (input.perfectClear && ratio >= 0.72) {
		rank = "S";
	} else if (input.perfectClear || ratio >= 0.65) {
		rank = "A";
	} else if (ratio >= 0.48) {
		rank = "B";
	}
	return { score, rank };
}

function isRankGrade(value: unknown): value is RankGrade {
	return value === "S" || value === "A" || value === "B" || value === "C";
}

function isDifficultyValue(value: unknown): value is Difficulty {
	return DIFFICULTIES.some((difficulty) => difficulty.value === value);
}

export function isValidLeaderboardList(
	value: unknown,
): value is LeaderboardEntry[] {
	if (!Array.isArray(value) || value.length > MAX_RANKING_ENTRIES) {
		return false;
	}
	return value.every((item) => {
		if (typeof item !== "object" || item === null || Array.isArray(item)) {
			return false;
		}
		const entry = item as Record<string, unknown>;
		return (
			typeof entry.id === "string" &&
			entry.id.length > 0 &&
			entry.id.length <= 80 &&
			typeof entry.label === "string" &&
			entry.label.length > 0 &&
			entry.label.length <= 80 &&
			isDifficultyValue(entry.difficulty) &&
			Number.isSafeInteger(entry.score) &&
			Number(entry.score) >= 0 &&
			isRankGrade(entry.rank) &&
			typeof entry.elapsedSeconds === "number" &&
			Number.isFinite(entry.elapsedSeconds) &&
			entry.elapsedSeconds >= 0 &&
			typeof entry.perfectClear === "boolean" &&
			typeof entry.livesMode === "boolean" &&
			typeof entry.recordedAt === "string" &&
			!Number.isNaN(Date.parse(entry.recordedAt)) &&
			(entry.dailyDate === undefined ||
				(typeof entry.dailyDate === "string" &&
					/^\d{4}-\d{2}-\d{2}$/.test(entry.dailyDate)))
		);
	});
}

export function sortLeaderboardEntries(
	entries: readonly LeaderboardEntry[],
): LeaderboardEntry[] {
	return [...entries]
		.sort((left, right) => {
			if (right.score !== left.score) {
				return right.score - left.score;
			}
			if (left.elapsedSeconds !== right.elapsedSeconds) {
				return left.elapsedSeconds - right.elapsedSeconds;
			}
			return left.recordedAt.localeCompare(right.recordedAt);
		})
		.slice(0, MAX_RANKING_ENTRIES);
}

export function readLeaderboardEntries(
	storage: Pick<Storage, "getItem">,
): LeaderboardEntry[] {
	const raw = storage.getItem(RANKINGS_STORAGE_KEY);
	if (raw === null) {
		return [];
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		throw new TypeError("Saved rankings are malformed.");
	}
	if (!isValidLeaderboardList(parsed)) {
		throw new TypeError("Saved rankings have an incompatible format.");
	}
	return sortLeaderboardEntries(parsed);
}

export function recordLeaderboardRun(
	storage: Pick<Storage, "getItem" | "setItem">,
	entry: LeaderboardEntry,
): LeaderboardEntry[] {
	const current = readLeaderboardEntries(storage);
	const sanitizedEntry: LeaderboardEntry = {
		...entry,
		id: entry.id.slice(0, 80),
		label: entry.label.trim().slice(0, 80) || "QR Seed",
		elapsedSeconds: Number(entry.elapsedSeconds.toFixed(3)),
	};
	const next = sortLeaderboardEntries([...current, sanitizedEntry]);
	storage.setItem(RANKINGS_STORAGE_KEY, JSON.stringify(next));
	return next;
}
