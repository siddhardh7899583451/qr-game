import {
	DEFAULT_DIFFICULTY,
	type GeneratedLevel,
	generateLevel,
	isDifficulty,
} from "../generator/levelGenerator";
import type { SanitizedQr } from "../security/sanitizeQr";
import { sanitizeQr } from "../security/sanitizeQr";
import { createDailyChallengeSeed } from "./gameState";

export type ResolvedInitialLevel = {
	seed: SanitizedQr;
	level: GeneratedLevel;
	fallbackMessage?: string;
};

function isUnsafeDeepLinkSeed(seed: string): boolean {
	return (
		/^\s*(?:javascript|vbscript)\s*:/i.test(seed) ||
		/^\s*data\s*:\s*text\/html(?:[;,]|$)/i.test(seed) ||
		/<\s*\/?\s*[a-z][^>]*>/i.test(seed)
	);
}

export async function resolveInitialLevel(
	search: string,
	date = new Date(),
): Promise<ResolvedInitialLevel> {
	const parameters = new URLSearchParams(search);
	const requestedDifficulty = parameters.get("difficulty");
	const difficulty = isDifficulty(requestedDifficulty)
		? requestedDifficulty
		: DEFAULT_DIFFICULTY;
	const difficultyMessage =
		requestedDifficulty !== null && !isDifficulty(requestedDifficulty)
			? `Unknown difficulty "${requestedDifficulty}"; Normal selected.`
			: undefined;
	const livesMode = parameters.get("mode") === "lives";
	const dailyText = createDailyChallengeSeed(date);
	const dailyDate = date.toISOString().slice(0, 10);
	const dailySeed = await sanitizeQr(dailyText);
	const dailyLevel = generateLevel(dailySeed, difficulty);
	dailyLevel.dailyChallengeDate = dailyDate;
	dailyLevel.livesMode = livesMode;
	const candidate = parameters.get("seed");
	if (candidate === null) {
		return {
			seed: dailySeed,
			level: dailyLevel,
			fallbackMessage: difficultyMessage,
		};
	}

	try {
		const seed = await sanitizeQr(candidate);
		if (seed.text.trim().length === 0) {
			throw new RangeError("URL seed is empty");
		}
		if (isUnsafeDeepLinkSeed(seed.text)) {
			throw new TypeError("URL seed contains markup or an executable scheme");
		}
		const level = generateLevel(seed, difficulty);
		level.livesMode = livesMode;
		if (seed.text === dailyText) {
			level.dailyChallengeDate = dailyDate;
		}
		return {
			seed,
			level,
			fallbackMessage: difficultyMessage,
		};
	} catch (error) {
		const reason =
			error instanceof Error ? error.message : "The URL seed is invalid";
		const seedMessage = `URL seed ignored (${reason}); today's Daily Challenge is ready.`;
		return {
			seed: dailySeed,
			level: dailyLevel,
			fallbackMessage: [difficultyMessage, seedMessage]
				.filter((message) => message !== undefined)
				.join(" "),
		};
	}
}
