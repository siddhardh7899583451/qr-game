import { describe, expect, it } from "vitest";
import {
	applyHazardHit,
	createDailyChallengeSeed,
	createHazardRespawnState,
	DEFAULT_LIVES,
	getBestTimeStorageKey,
	getPerfectClearStorageKey,
	HAZARD_INVULNERABILITY_MS,
	readBestTimeSeconds,
	readPerfectClear,
	savePerfectClear,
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

	it("keeps unlimited respawns when lives mode is off and ends the run at zero lives", () => {
		expect(applyHazardHit(undefined)).toEqual({
			livesRemaining: undefined,
			failed: false,
		});
		const afterFirst = applyHazardHit(DEFAULT_LIVES);
		expect(afterFirst).toEqual({
			livesRemaining: 2,
			failed: false,
		});
		const afterSecond = applyHazardHit(afterFirst.livesRemaining);
		expect(afterSecond).toEqual({
			livesRemaining: 1,
			failed: false,
		});
		expect(applyHazardHit(afterSecond.livesRemaining)).toEqual({
			livesRemaining: 0,
			failed: true,
		});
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

describe("perfect clear persistence", () => {
	it("tracks campaign perfect clears independently from best times", () => {
		const values = new Map<string, string>();
		const storage = {
			getItem: (key: string) => values.get(key) ?? null,
			setItem: (key: string, value: string) => values.set(key, value),
		};
		const key = getPerfectClearStorageKey("", "hard", "level-050");

		expect(key).toBe("qr-game-perfect-level-level-050-hard");
		expect(readPerfectClear(storage, "", "hard", "level-050")).toBe(false);
		savePerfectClear(storage, "", "hard", "level-050");
		expect(readPerfectClear(storage, "", "hard", "level-050")).toBe(true);
		expect(readBestTimeSeconds(storage, "", "hard", "level-050")).toBe(
			undefined,
		);
	});

	it("keeps free-seed records isolated by seed and difficulty", () => {
		const values = new Map<string, string>();
		const storage = {
			getItem: (key: string) => values.get(key) ?? null,
			setItem: (key: string, value: string) => values.set(key, value),
		};
		savePerfectClear(storage, "seed-a", "nightmare");

		expect(readPerfectClear(storage, "seed-a", "nightmare")).toBe(true);
		expect(readPerfectClear(storage, "seed-a", "expert")).toBe(false);
		expect(readPerfectClear(storage, "seed-b", "nightmare")).toBe(false);
	});
});
