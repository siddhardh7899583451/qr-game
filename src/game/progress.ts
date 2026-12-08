import type { Difficulty } from "../generator/levelGenerator";
import {
	isValidLeaderboardList,
	type LeaderboardEntry,
	RANKINGS_STORAGE_KEY,
	sortLeaderboardEntries,
} from "./scoring";

export const PROGRESS_STORAGE_KEY = "qr-game-profile-v1";
const PROGRESS_EXPORT_VERSION = 1;
export const MAX_PROGRESS_IMPORT_BYTES = 1_048_576;

const difficultyValues: readonly Difficulty[] = [
	"beginner",
	"easy",
	"normal",
	"hard",
	"expert",
	"nightmare",
];
const biomeNames = ["Mosswood", "Ember", "Tidal", "Dusk"] as const;
const CAMPAIGN_LEVEL_ID_PATTERN = /^level-(?:00[1-9]|0[1-9][0-9]|100)$/;

export function isSupportedBiome(
	value: string,
): value is (typeof biomeNames)[number] {
	return biomeNames.some((biome) => biome === value);
}

export type AchievementId =
	| "first-clear"
	| "first-perfect"
	| "levels-10"
	| "levels-50"
	| "campaign-100"
	| "nightmare-first"
	| "nightmare-10"
	| "daily-7"
	| "daily-30"
	| "coins-100"
	| "perfect-10"
	| "qr-scans-5";

export type ProgressProfile = {
	version: 1;
	gamesPlayed: number;
	levelsCompleted: number;
	perfectClears: number;
	totalCoins: number;
	totalPlaytimeSeconds: number;
	bestCompletionTimeSeconds: number | null;
	campaignLevelIds: string[];
	nightmareClears: number;
	dailyCompletionDates: string[];
	qrScans: number;
	difficultyBreakdown: Record<Difficulty, number>;
	biomeCounts: Record<(typeof biomeNames)[number], number>;
	unlockedAchievements: AchievementId[];
};

export type CompletionRecord = {
	difficulty: Difficulty;
	biome: (typeof biomeNames)[number];
	elapsedSeconds: number;
	perfectClear: boolean;
	campaignLevelId?: string;
	dailyDate?: string;
};

export const ACHIEVEMENTS: readonly {
	id: AchievementId;
	name: string;
	description: string;
}[] = [
	{
		id: "first-clear",
		name: "First Steps",
		description: "Complete your first level.",
	},
	{
		id: "first-perfect",
		name: "Flawless",
		description: "Complete a level after collecting every coin.",
	},
	{
		id: "levels-10",
		name: "Maze Regular",
		description: "Complete 10 levels.",
	},
	{
		id: "levels-50",
		name: "Maze Explorer",
		description: "Complete 50 levels.",
	},
	{
		id: "campaign-100",
		name: "The Long Way Through",
		description: "Complete all 100 campaign levels.",
	},
	{
		id: "nightmare-first",
		name: "Into the Dark",
		description: "Complete a Nightmare level.",
	},
	{
		id: "nightmare-10",
		name: "Night Terrors",
		description: "Complete 10 Nightmare levels.",
	},
	{
		id: "daily-7",
		name: "Week of Mazes",
		description: "Complete daily challenges on seven consecutive UTC dates.",
	},
	{
		id: "daily-30",
		name: "Daily Devotion",
		description: "Complete daily challenges on 30 consecutive UTC dates.",
	},
	{
		id: "coins-100",
		name: "Pocket Full",
		description: "Collect 100 coins across completed levels.",
	},
	{
		id: "perfect-10",
		name: "Perfectionist",
		description: "Earn 10 perfect clears.",
	},
	{
		id: "qr-scans-5",
		name: "Code Reader",
		description: "Scan five valid QR codes.",
	},
];

export function createEmptyProgressProfile(): ProgressProfile {
	return {
		version: 1,
		gamesPlayed: 0,
		levelsCompleted: 0,
		perfectClears: 0,
		totalCoins: 0,
		totalPlaytimeSeconds: 0,
		bestCompletionTimeSeconds: null,
		campaignLevelIds: [],
		nightmareClears: 0,
		dailyCompletionDates: [],
		qrScans: 0,
		difficultyBreakdown: {
			beginner: 0,
			easy: 0,
			normal: 0,
			hard: 0,
			expert: 0,
			nightmare: 0,
		},
		biomeCounts: { Mosswood: 0, Ember: 0, Tidal: 0, Dusk: 0 },
		unlockedAchievements: [],
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
	return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isDuration(value: unknown): value is number {
	return (
		typeof value === "number" &&
		Number.isFinite(value) &&
		value >= 0 &&
		value <= 1_000_000_000
	);
}

function isIsoDate(value: unknown): value is string {
	if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}
	const date = new Date(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
	);
}

function isProgressProfile(value: unknown): value is ProgressProfile {
	if (!isRecord(value) || value.version !== 1) {
		return false;
	}
	if (
		![
			"gamesPlayed",
			"levelsCompleted",
			"perfectClears",
			"totalCoins",
			"nightmareClears",
			"qrScans",
		].every((key) => isCount(value[key])) ||
		!isDuration(value.totalPlaytimeSeconds) ||
		!(
			value.bestCompletionTimeSeconds === null ||
			isDuration(value.bestCompletionTimeSeconds)
		) ||
		!Array.isArray(value.campaignLevelIds) ||
		value.campaignLevelIds.some(
			(id) => typeof id !== "string" || !CAMPAIGN_LEVEL_ID_PATTERN.test(id),
		) ||
		new Set(value.campaignLevelIds).size !== value.campaignLevelIds.length ||
		!Array.isArray(value.dailyCompletionDates) ||
		value.dailyCompletionDates.length > 10_000 ||
		value.dailyCompletionDates.some((date) => !isIsoDate(date)) ||
		!Array.isArray(value.unlockedAchievements) ||
		new Set(value.unlockedAchievements).size !==
			value.unlockedAchievements.length ||
		value.unlockedAchievements.some(
			(id) => !ACHIEVEMENTS.some((achievement) => achievement.id === id),
		)
	) {
		return false;
	}
	const difficulties = value.difficultyBreakdown;
	const biomes = value.biomeCounts;
	const shapeIsValid =
		isRecord(difficulties) &&
		difficultyValues.every((difficulty) => isCount(difficulties[difficulty])) &&
		isRecord(biomes) &&
		biomeNames.every((biome) => isCount(biomes[biome]));
	if (!shapeIsValid) return false;
	const profile = value as unknown as ProgressProfile;
	if (
		profile.levelsCompleted > profile.gamesPlayed ||
		profile.perfectClears > profile.levelsCompleted ||
		profile.nightmareClears > profile.levelsCompleted
	) {
		return false;
	}
	const earned = new Set(
		getEarnedAchievementIds({ ...profile, unlockedAchievements: [] }),
	);
	return profile.unlockedAchievements.every((id) => earned.has(id));
}

export function readProgressProfile(
	storage: Pick<Storage, "getItem" | "setItem">,
): ProgressProfile {
	const saved = storage.getItem(PROGRESS_STORAGE_KEY);
	if (saved === null) {
		return createEmptyProgressProfile();
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(saved);
	} catch {
		throw new TypeError("Saved progress is malformed; it was left unchanged.");
	}
	if (!isProgressProfile(parsed)) {
		throw new TypeError("Saved progress has an incompatible format.");
	}
	return parsed;
}

export function getDailyStreaks(
	dates: readonly string[],
	today = new Date().toISOString().slice(0, 10),
): { current: number; longest: number } {
	const sorted = [...new Set(dates.filter(isIsoDate))].sort();
	let longest = 0;
	let run = 0;
	let previous: string | undefined;
	for (const date of sorted) {
		const day = Date.parse(`${date}T00:00:00Z`);
		run =
			previous !== undefined &&
			day - Date.parse(`${previous}T00:00:00Z`) === 86_400_000
				? run + 1
				: 1;
		longest = Math.max(longest, run);
		previous = date;
	}
	const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000)
		.toISOString()
		.slice(0, 10);
	if (previous !== today && previous !== yesterday) {
		return { current: 0, longest };
	}
	return { current: run, longest };
}

function getEarnedAchievementIds(
	profile: ProgressProfile,
	today?: string,
): AchievementId[] {
	const streaks = getDailyStreaks(profile.dailyCompletionDates, today);
	const meets: Record<AchievementId, boolean> = {
		"first-clear": profile.levelsCompleted >= 1,
		"first-perfect": profile.perfectClears >= 1,
		"levels-10": profile.levelsCompleted >= 10,
		"levels-50": profile.levelsCompleted >= 50,
		"campaign-100": profile.campaignLevelIds.length >= 100,
		"nightmare-first": profile.nightmareClears >= 1,
		"nightmare-10": profile.nightmareClears >= 10,
		"daily-7": streaks.longest >= 7,
		"daily-30": streaks.longest >= 30,
		"coins-100": profile.totalCoins >= 100,
		"perfect-10": profile.perfectClears >= 10,
		"qr-scans-5": profile.qrScans >= 5,
	};
	const earned: AchievementId[] = [];
	for (const achievement of ACHIEVEMENTS) {
		if (
			meets[achievement.id] &&
			!profile.unlockedAchievements.includes(achievement.id)
		) {
			earned.push(achievement.id);
		}
	}
	return earned;
}

export function recordGameStarted(
	storage: Pick<Storage, "getItem" | "setItem">,
): void {
	const profile = readProgressProfile(storage);
	if (profile.gamesPlayed === Number.MAX_SAFE_INTEGER) {
		throw new RangeError("Game counter exceeds the supported limit.");
	}
	profile.gamesPlayed += 1;
	storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
}

export function recordPlaytime(
	storage: Pick<Storage, "getItem" | "setItem">,
	seconds: number,
): void {
	if (!isDuration(seconds) || seconds > 86_400) {
		throw new TypeError("Playtime increment is invalid.");
	}
	if (seconds === 0) return;
	const profile = readProgressProfile(storage);
	const next = profile.totalPlaytimeSeconds + seconds;
	if (!isDuration(next)) {
		throw new RangeError("Total playtime exceeds the supported limit.");
	}
	profile.totalPlaytimeSeconds = next;
	storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
}

export function recordQrScan(
	storage: Pick<Storage, "getItem" | "setItem">,
): AchievementId[] {
	const profile = readProgressProfile(storage);
	if (profile.qrScans === Number.MAX_SAFE_INTEGER) {
		throw new RangeError("QR scan counter exceeds the supported limit.");
	}
	profile.qrScans += 1;
	const newlyEarned = getEarnedAchievementIds(profile);
	profile.unlockedAchievements.push(...newlyEarned);
	storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
	return newlyEarned;
}

export function recordCoinCollected(
	storage: Pick<Storage, "getItem" | "setItem">,
): AchievementId[] {
	const profile = readProgressProfile(storage);
	if (profile.totalCoins === Number.MAX_SAFE_INTEGER) {
		throw new RangeError("Coin counter exceeds the supported limit.");
	}
	profile.totalCoins += 1;
	const newlyEarned = getEarnedAchievementIds(profile);
	profile.unlockedAchievements.push(...newlyEarned);
	storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
	return newlyEarned;
}

export function recordLevelCompletion(
	storage: Pick<Storage, "getItem" | "setItem">,
	record: CompletionRecord,
): AchievementId[] {
	if (
		!isDuration(record.elapsedSeconds) ||
		!difficultyValues.includes(record.difficulty) ||
		!biomeNames.includes(record.biome) ||
		(record.campaignLevelId !== undefined &&
			!CAMPAIGN_LEVEL_ID_PATTERN.test(record.campaignLevelId)) ||
		(record.dailyDate !== undefined && !isIsoDate(record.dailyDate))
	) {
		throw new TypeError("Completion record contains invalid values.");
	}
	const profile = readProgressProfile(storage);
	if (
		profile.levelsCompleted === Number.MAX_SAFE_INTEGER ||
		profile.gamesPlayed < profile.levelsCompleted + 1 ||
		profile.difficultyBreakdown[record.difficulty] ===
			Number.MAX_SAFE_INTEGER ||
		profile.perfectClears + Number(record.perfectClear) >
			Number.MAX_SAFE_INTEGER ||
		profile.nightmareClears + Number(record.difficulty === "nightmare") >
			Number.MAX_SAFE_INTEGER
	) {
		throw new RangeError("Progress counters exceed the supported limit.");
	}
	profile.levelsCompleted += 1;
	profile.bestCompletionTimeSeconds =
		profile.bestCompletionTimeSeconds === null
			? record.elapsedSeconds
			: Math.min(profile.bestCompletionTimeSeconds, record.elapsedSeconds);
	profile.difficultyBreakdown[record.difficulty] += 1;
	profile.biomeCounts[record.biome] += 1;
	if (record.perfectClear) {
		profile.perfectClears += 1;
	}
	if (record.difficulty === "nightmare") {
		profile.nightmareClears += 1;
	}
	if (
		record.campaignLevelId !== undefined &&
		!profile.campaignLevelIds.includes(record.campaignLevelId)
	) {
		profile.campaignLevelIds.push(record.campaignLevelId);
	}
	if (
		record.dailyDate !== undefined &&
		!profile.dailyCompletionDates.includes(record.dailyDate)
	) {
		profile.dailyCompletionDates.push(record.dailyDate);
		profile.dailyCompletionDates.sort();
	}
	const newlyEarned = getEarnedAchievementIds(profile);
	profile.unlockedAchievements.push(...newlyEarned);
	storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
	return newlyEarned;
}

function unlockSatisfiedAchievements(
	storage: Pick<Storage, "getItem" | "setItem">,
): AchievementId[] {
	const profile = readProgressProfile(storage);
	const newlyEarned = getEarnedAchievementIds(profile);
	if (newlyEarned.length > 0) {
		profile.unlockedAchievements.push(...newlyEarned);
		storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(profile));
	}
	return newlyEarned;
}

export function createProgressExport(
	storage: Pick<Storage, "length" | "key" | "getItem">,
): string {
	const entries: Record<string, string> = {};
	for (let index = 0; index < storage.length; index += 1) {
		const key = storage.key(index);
		if (key?.startsWith("qr-game-")) {
			const value = storage.getItem(key);
			if (value !== null) {
				if (!validateProgressEntry(key, value)) {
					throw new TypeError(
						`Saved progress entry is invalid and was not exported: ${key}`,
					);
				}
				entries[key] = value;
			}
		}
	}
	const json = JSON.stringify({
		schemaVersion: PROGRESS_EXPORT_VERSION,
		entries,
	});
	if (new TextEncoder().encode(json).byteLength > MAX_PROGRESS_IMPORT_BYTES) {
		throw new RangeError("Progress export is larger than the supported limit.");
	}
	return json;
}

function validateProgressEntry(key: string, value: unknown): value is string {
	if (typeof value !== "string" || value.length > 100_000) {
		return false;
	}
	if (key === PROGRESS_STORAGE_KEY) {
		try {
			return isProgressProfile(JSON.parse(value));
		} catch {
			return false;
		}
	}
	if (key === RANKINGS_STORAGE_KEY) {
		try {
			return isValidLeaderboardList(JSON.parse(value));
		} catch {
			return false;
		}
	}
	const difficultyPattern = "(?:beginner|easy|normal|hard|expert|nightmare)";
	const bestTime =
		new RegExp(
			`^qr-game-best-level-${CAMPAIGN_LEVEL_ID_PATTERN.source.slice(1, -1)}-${difficultyPattern}$`,
		).test(key) ||
		new RegExp(`^qr-game-best-[\\da-f]+-${difficultyPattern}$`).test(key) ||
		/^qr-game-best-[\da-f]+$/.test(key);
	if (bestTime) {
		const seconds = Number(value);
		return Number.isFinite(seconds) && seconds >= 0;
	}
	const perfectClear =
		new RegExp(
			`^qr-game-perfect-level-${CAMPAIGN_LEVEL_ID_PATTERN.source.slice(1, -1)}-${difficultyPattern}$`,
		).test(key) ||
		new RegExp(`^qr-game-perfect-[\\da-f]+-${difficultyPattern}$`).test(key);
	return perfectClear && value === "true";
}

function validateImport(json: string): Record<string, string> {
	if (new TextEncoder().encode(json).byteLength > MAX_PROGRESS_IMPORT_BYTES) {
		throw new RangeError("Progress file exceeds the 1 MB import limit.");
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(json);
	} catch {
		throw new TypeError("Progress file is not valid JSON.");
	}
	if (
		!isRecord(parsed) ||
		parsed.schemaVersion !== PROGRESS_EXPORT_VERSION ||
		!isRecord(parsed.entries)
	) {
		throw new TypeError("Progress file has an unsupported format or version.");
	}
	const entries: Record<string, string> = {};
	for (const [key, value] of Object.entries(parsed.entries)) {
		if (!key.startsWith("qr-game-") || !validateProgressEntry(key, value)) {
			throw new TypeError(`Progress file contains an invalid entry: ${key}`);
		}
		entries[key] = value;
	}
	return entries;
}

function mergeProgressEntries(
	current: Record<string, string>,
	incoming: Record<string, string>,
): Record<string, string> {
	const merged = { ...current };
	for (const [key, value] of Object.entries(incoming)) {
		const existing = merged[key];
		if (existing === undefined) {
			merged[key] = value;
			continue;
		}
		if (key.startsWith("qr-game-best-")) {
			merged[key] = String(Math.min(Number(existing), Number(value)));
		} else if (key.startsWith("qr-game-perfect-")) {
			merged[key] = "true";
		} else if (key === PROGRESS_STORAGE_KEY) {
			const left = JSON.parse(existing) as ProgressProfile;
			const right = JSON.parse(value) as ProgressProfile;
			const combined = createEmptyProgressProfile();
			for (const field of [
				"gamesPlayed",
				"levelsCompleted",
				"perfectClears",
				"totalCoins",
				"totalPlaytimeSeconds",
				"nightmareClears",
				"qrScans",
			] as const) {
				combined[field] = Math.max(left[field], right[field]);
			}
			combined.bestCompletionTimeSeconds =
				left.bestCompletionTimeSeconds === null
					? right.bestCompletionTimeSeconds
					: right.bestCompletionTimeSeconds === null
						? left.bestCompletionTimeSeconds
						: Math.min(
								left.bestCompletionTimeSeconds,
								right.bestCompletionTimeSeconds,
							);
			combined.campaignLevelIds = [
				...new Set([...left.campaignLevelIds, ...right.campaignLevelIds]),
			];
			combined.dailyCompletionDates = [
				...new Set([
					...left.dailyCompletionDates,
					...right.dailyCompletionDates,
				]),
			].sort();
			combined.unlockedAchievements = [
				...new Set([
					...left.unlockedAchievements,
					...right.unlockedAchievements,
				]),
			];
			for (const difficulty of difficultyValues) {
				combined.difficultyBreakdown[difficulty] = Math.max(
					left.difficultyBreakdown[difficulty],
					right.difficultyBreakdown[difficulty],
				);
			}
			for (const biome of biomeNames) {
				combined.biomeCounts[biome] = Math.max(
					left.biomeCounts[biome],
					right.biomeCounts[biome],
				);
			}
			merged[key] = JSON.stringify(combined);
		} else if (key === RANKINGS_STORAGE_KEY) {
			const left = JSON.parse(existing) as LeaderboardEntry[];
			const right = JSON.parse(value) as LeaderboardEntry[];
			const seen = new Set<string>();
			const combined: LeaderboardEntry[] = [];
			for (const entry of [...left, ...right]) {
				const fingerprint = `${entry.id}:${entry.difficulty}:${entry.score}:${entry.recordedAt}`;
				if (!seen.has(fingerprint)) {
					seen.add(fingerprint);
					combined.push(entry);
				}
			}
			merged[key] = JSON.stringify(sortLeaderboardEntries(combined));
		}
	}
	return merged;
}

export function importProgress(
	storage: Storage,
	json: string,
	mode: "merge" | "replace",
): AchievementId[] {
	const incoming = validateImport(json);
	const before: Record<string, string> = {};
	for (let index = 0; index < storage.length; index += 1) {
		const key = storage.key(index);
		if (key?.startsWith("qr-game-")) {
			const value = storage.getItem(key);
			if (value !== null) before[key] = value;
		}
	}
	const current = mode === "merge" ? { ...before } : {};
	if (
		mode === "merge" &&
		Object.entries(current).some(
			([key, value]) => !validateProgressEntry(key, value),
		)
	) {
		throw new TypeError(
			"Current progress contains invalid data; merge was canceled.",
		);
	}
	const next =
		mode === "merge" ? mergeProgressEntries(current, incoming) : incoming;
	let newlyEarned: AchievementId[] = [];
	try {
		for (const key of Object.keys(before)) storage.removeItem(key);
		for (const [key, value] of Object.entries(next))
			storage.setItem(key, value);
		if (storage.getItem(PROGRESS_STORAGE_KEY) !== null) {
			newlyEarned = unlockSatisfiedAchievements(storage);
		}
	} catch (error) {
		try {
			for (let index = storage.length - 1; index >= 0; index -= 1) {
				const key = storage.key(index);
				if (key?.startsWith("qr-game-")) storage.removeItem(key);
			}
			for (const [key, value] of Object.entries(before)) {
				storage.setItem(key, value);
			}
		} catch {
			throw new Error(
				"Progress import failed and automatic rollback was incomplete.",
			);
		}
		throw new Error(
			error instanceof Error
				? `Progress import failed; existing progress was restored: ${error.message}`
				: "Progress import failed; existing progress was restored.",
		);
	}
	return newlyEarned;
}
