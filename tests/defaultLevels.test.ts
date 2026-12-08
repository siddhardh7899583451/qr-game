import { describe, expect, it } from "vitest";
import { generateLevel } from "../src/generator/levelGenerator";
import { isSolvable } from "../src/generator/solvability";
import { DEFAULT_LEVELS } from "../src/levels/defaultLevels";
import { sanitizeQr } from "../src/security/sanitizeQr";

describe("default campaign levels", () => {
	it("contains exactly 100 uniquely identified, seeded levels in the intended tiers", () => {
		expect(DEFAULT_LEVELS).toHaveLength(100);
		expect(new Set(DEFAULT_LEVELS.map(({ id }) => id)).size).toBe(100);
		expect(new Set(DEFAULT_LEVELS.map(({ seed }) => seed)).size).toBe(100);
		expect(
			DEFAULT_LEVELS.slice(0, 20).every(
				({ difficulty }) => difficulty === "easy",
			),
		).toBe(true);
		expect(
			DEFAULT_LEVELS.slice(20, 45).every(
				({ difficulty }) => difficulty === "normal",
			),
		).toBe(true);
		expect(
			DEFAULT_LEVELS.slice(45, 70).every(
				({ difficulty }) => difficulty === "hard",
			),
		).toBe(true);
		expect(
			DEFAULT_LEVELS.slice(70, 90).every(
				({ difficulty }) => difficulty === "expert",
			),
		).toBe(true);
		expect(
			DEFAULT_LEVELS.slice(90).every(
				({ difficulty }) => difficulty === "nightmare",
			),
		).toBe(true);
	});

	it("generates a valid and hazard-solvable maze for every campaign seed", async () => {
		for (const entry of DEFAULT_LEVELS) {
			const level = generateLevel(
				await sanitizeQr(entry.seed),
				entry.difficulty,
			);
			const wallsWithHazards = level.walls.map((row) => [...row]);

			expect(level.difficulty, entry.id).toBe(entry.difficulty);
			expect(level.hazards.length, entry.id).toBeLessThanOrEqual(
				entry.difficulty === "nightmare" ? 16 : 12,
			);
			for (const hazard of level.hazards) {
				const row = wallsWithHazards[hazard.row];
				if (row) {
					row[hazard.col] = true;
				}
			}
			expect(
				isSolvable(wallsWithHazards, level.spawn, level.goal),
				`${entry.id} (${entry.seed}) must remain solvable`,
			).toBe(true);
		}
	});
});
