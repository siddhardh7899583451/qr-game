import { describe, expect, it } from "vitest";
import { DIFFICULTIES, generateLevel } from "../src/generator/levelGenerator";
import {
	getReachablePositions,
	isSolvable,
} from "../src/generator/solvability";
import { sanitizeQr } from "../src/security/sanitizeQr";

describe("QR level generation", () => {
	it("creates identical grids and entity coordinates for identical QR strings", async () => {
		const first = generateLevel(
			await sanitizeQr("milestone-one-deterministic"),
		);
		const second = generateLevel(
			await sanitizeQr("milestone-one-deterministic"),
		);

		expect(second).toEqual(first);
		expect(first.walls[0]?.every(Boolean)).toBe(true);
		expect(first.walls.at(-1)?.every(Boolean)).toBe(true);
		expect(isSolvable(first.walls, first.spawn, first.goal)).toBe(true);
	});

	it("maps QR dark modules to walls and light modules to floor inside the border", async () => {
		const level = generateLevel(await sanitizeQr("qr-wall-floor-check"));
		const interior = level.walls
			.slice(1, -1)
			.flatMap((row) => row.slice(1, -1));

		expect(interior).toContain(true);
		expect(interior).toContain(false);
		expect(level.walls.every((row) => row.length === level.walls.length)).toBe(
			true,
		);
	});

	it("generates deterministic, solvable levels with every ordered difficulty", async () => {
		const sanitized = await sanitizeQr("difficulty-scaling-seed");
		const levels = DIFFICULTIES.map(({ value }) =>
			generateLevel(sanitized, value),
		);
		const hazardCounts = levels.map((level) => level.hazards.length);

		expect(levels.map((level) => level.difficulty)).toEqual(
			DIFFICULTIES.map(({ value }) => value),
		);
		expect(hazardCounts[0]).toBe(0);
		for (let index = 1; index < hazardCounts.length; index += 1) {
			expect(hazardCounts[index]).toBeGreaterThanOrEqual(
				hazardCounts[index - 1] ?? 0,
			);
		}
		expect(hazardCounts.at(-1)).toBeLessThanOrEqual(16);

		for (const level of levels) {
			expect(generateLevel(sanitized, level.difficulty)).toEqual(level);
			const wallsWithHazards = level.walls.map((row) => [...row]);
			for (const hazard of level.hazards) {
				const row = wallsWithHazards[hazard.row];
				if (row) {
					row[hazard.col] = true;
				}
			}
			expect(isSolvable(wallsWithHazards, level.spawn, level.goal)).toBe(true);
		}
	});

	it("uses the documented difficulty multipliers and Nightmare hazard cap", async () => {
		expect(
			DIFFICULTIES.map(({ value, hazardMultiplier }) => [
				value,
				hazardMultiplier,
			]),
		).toEqual([
			["beginner", 0],
			["easy", 0.5],
			["normal", 1],
			["hard", 2],
			["expert", 3],
			["nightmare", 4],
		]);

		const sanitized = await sanitizeQr(`hazard-cap-${"x".repeat(180)}`);
		expect(generateLevel(sanitized, "expert").hazards).toHaveLength(12);
		expect(generateLevel(sanitized, "nightmare").hazards).toHaveLength(16);
	});

	it("keeps a hazard-free route for 20 diverse QR payloads", async () => {
		const payloads = [
			"1",
			"QR",
			"hello world",
			"https://example.com",
			"https://example.com/search?q=maze&mode=play",
			"WIFI:T:WPA;S:HomeNetwork;P:correct-horse-battery;;",
			"WIFI:T:nopass;S:Guest-WiFi;;",
			"QR-GAME-DAILY-2026-01-01",
			"QR-GAME-DAILY-2026-06-15",
			"QR-GAME-DAILY-2026-12-31",
			"short seed with spaces",
			"unicode-safe-🌱",
			"mailto:player@example.com",
			"tel:+15551234567",
			"geo:37.421998,-122.084",
			"A".repeat(200),
			"0123456789".repeat(40),
			`maze/level?seed=${"abc123".repeat(100)}`,
			"X".repeat(1_000),
			"0123456789abcdef".repeat(100),
		];

		for (const payload of payloads) {
			const level = generateLevel(await sanitizeQr(payload));
			const wallsWithHazards = level.walls.map((row) => [...row]);

			for (const hazard of level.hazards) {
				expect(hazard).not.toEqual(level.spawn);
				expect(hazard).not.toEqual(level.goal);
				expect(wallsWithHazards[hazard.row]?.[hazard.col]).toBe(false);
				const row = wallsWithHazards[hazard.row];
				if (row) {
					row[hazard.col] = true;
				}
			}

			expect(
				isSolvable(wallsWithHazards, level.spawn, level.goal),
				`hazard-free route missing for ${payload.slice(0, 80)}`,
			).toBe(true);
			const reachable = new Set(
				getReachablePositions(wallsWithHazards, level.spawn).map(
					(position) => `${position.row}:${position.col}`,
				),
			);
			for (const coin of level.coins) {
				expect(
					reachable.has(`${coin.row}:${coin.col}`),
					`coin is unreachable for ${payload.slice(0, 80)}`,
				).toBe(true);
			}
		}
	});

	it("keeps every coin and the exit reachable at every difficulty", async () => {
		const seeds = [
			"all-objectives-01",
			"all-objectives-02",
			`all-objectives-${"wide-qr-payload-".repeat(12)}`,
		];

		for (const seed of seeds) {
			const sanitized = await sanitizeQr(seed);
			for (const { value } of DIFFICULTIES) {
				const level = generateLevel(sanitized, value);
				const wallsWithHazards = level.walls.map((row) => [...row]);
				for (const hazard of level.hazards) {
					const row = wallsWithHazards[hazard.row];
					if (row) {
						row[hazard.col] = true;
					}
				}
				const reachable = new Set(
					getReachablePositions(wallsWithHazards, level.spawn).map(
						(position) => `${position.row}:${position.col}`,
					),
				);

				expect(reachable.has(`${level.goal.row}:${level.goal.col}`)).toBe(true);
				for (const coin of level.coins) {
					expect(reachable.has(`${coin.row}:${coin.col}`)).toBe(true);
				}
			}
		}
	});
});
