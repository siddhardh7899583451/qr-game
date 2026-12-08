import {
	type GeneratedLevel,
	generateLevel,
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
	const dailyText = createDailyChallengeSeed(date);
	const dailySeed = await sanitizeQr(dailyText);
	const dailyLevel = generateLevel(dailySeed);
	const candidate = new URLSearchParams(search).get("seed");
	if (candidate === null) {
		return { seed: dailySeed, level: dailyLevel };
	}

	try {
		const seed = await sanitizeQr(candidate);
		if (seed.text.trim().length === 0) {
			throw new RangeError("URL seed is empty");
		}
		if (isUnsafeDeepLinkSeed(seed.text)) {
			throw new TypeError("URL seed contains markup or an executable scheme");
		}
		return { seed, level: generateLevel(seed) };
	} catch (error) {
		const reason =
			error instanceof Error ? error.message : "The URL seed is invalid";
		return {
			seed: dailySeed,
			level: dailyLevel,
			fallbackMessage: `URL seed ignored (${reason}); today's Daily Challenge is ready.`,
		};
	}
}
