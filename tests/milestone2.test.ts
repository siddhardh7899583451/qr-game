import { describe, expect, it } from "vitest";
import {
	createDailyChallengeSeed,
	createHazardRespawnState,
	getBestTimeStorageKey,
	HAZARD_INVULNERABILITY_MS,
	readBestTimeSeconds,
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

describe("difficulty best times", () => {
	it("prefers tier keys and falls back to the legacy key only for Normal", () => {
		const values = new Map<string, string>();
		const storage = {
			getItem: (key: string) => values.get(key) ?? null,
		};
		const legacyKey = "qr-game-best-shared-hash";
		const normalKey = getBestTimeStorageKey("shared-hash", "normal");
		values.set(legacyKey, "42.5");

		expect(readBestTimeSeconds(storage, "shared-hash", "normal")).toBe(42.5);
		expect(readBestTimeSeconds(storage, "shared-hash", "hard")).toBeUndefined();

		values.set(normalKey, "30.25");
		expect(readBestTimeSeconds(storage, "shared-hash", "normal")).toBe(30.25);
	});

	it("stores campaign results by level id and difficulty, including Nightmare", () => {
		const values = new Map<string, string>([
			["qr-game-best-level-level-091-nightmare", "18.75"],
		]);
		const storage = {
			getItem: (key: string) => values.get(key) ?? null,
		};

		expect(getBestTimeStorageKey("", "nightmare", "level-091")).toBe(
			"qr-game-best-level-level-091-nightmare",
		);
		expect(
			readBestTimeSeconds(storage, "unused-hash", "nightmare", "level-091"),
		).toBe(18.75);
		expect(
			readBestTimeSeconds(storage, "unused-hash", "nightmare", "level-092"),
		).toBeUndefined();
		expect(
			readBestTimeSeconds(storage, "shared-hash", "normal", "level-001"),
		).toBeUndefined();
	});
});
