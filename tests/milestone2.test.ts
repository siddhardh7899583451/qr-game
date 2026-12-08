import { describe, expect, it } from "vitest";
import {
	createDailyChallengeSeed,
	createHazardRespawnState,
	HAZARD_INVULNERABILITY_MS,
} from "../src/game/gameState";
import { generateLevel } from "../src/generator/levelGenerator";
import { sanitizeQr } from "../src/security/sanitizeQr";

describe("daily QR challenge", () => {
	it("uses the UTC date and generates the same level for the same day", async () => {
		const date = new Date("2026-12-08T23:59:00Z");
		const dailySeed = createDailyChallengeSeed(date);
		const sameDaySeed = createDailyChallengeSeed(new Date(date));

		expect(dailySeed).toBe("QR-GAME-DAILY-2026-12-08");
		expect(sameDaySeed).toBe(dailySeed);
		expect(generateLevel(await sanitizeQr(dailySeed))).toEqual(
			generateLevel(await sanitizeQr(sameDaySeed)),
		);
	});

	it("converts non-UTC instants to the UTC challenge date", () => {
		expect(
			createDailyChallengeSeed(new Date("2026-12-08T00:15:00+05:30")),
		).toBe("QR-GAME-DAILY-2026-12-07");
	});
});

describe("hazard respawn", () => {
	it("returns the spawn tile with a brief invulnerability window", () => {
		const spawn = { row: 4, col: 7 };
		const respawn = createHazardRespawnState(spawn);

		expect(respawn).toEqual({
			spawn: { row: 4, col: 7 },
			invulnerabilityMs: HAZARD_INVULNERABILITY_MS,
		});
		expect(respawn.spawn).not.toBe(spawn);
	});
});
