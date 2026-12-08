import { describe, expect, it } from "vitest";
import { createProgressExport, importProgress } from "../src/game/progress";
import {
	calculateLevelScore,
	MAX_RANKING_ENTRIES,
	RANKINGS_STORAGE_KEY,
	readLeaderboardEntries,
	recordLeaderboardRun,
} from "../src/game/scoring";

class MemoryStorage implements Storage {
	private readonly values = new Map<string, string>();
	public get length(): number {
		return this.values.size;
	}
	public clear(): void {
		this.values.clear();
	}
	public getItem(key: string): string | null {
		return this.values.get(key) ?? null;
	}
	public key(index: number): string | null {
		return [...this.values.keys()][index] ?? null;
	}
	public removeItem(key: string): void {
		this.values.delete(key);
	}
	public setItem(key: string, value: string): void {
		this.values.set(key, value);
	}
}

describe("level scoring and rank calculation", () => {
	it("rewards fast, perfect, high-difficulty, and lives-mode runs with higher scores and S rank", () => {
		const sRank = calculateLevelScore({
			difficulty: "nightmare",
			elapsedSeconds: 8,
			coinsCollected: 4,
			coinTotal: 4,
			moves: 18,
			perfectClear: true,
			livesMode: true,
			livesRemaining: 3,
		});
		const cRank = calculateLevelScore({
			difficulty: "beginner",
			elapsedSeconds: 120,
			coinsCollected: 0,
			coinTotal: 4,
			moves: 90,
			perfectClear: false,
		});

		expect(sRank.rank).toBe("S");
		expect(cRank.rank).toBe("C");
		expect(sRank.score).toBeGreaterThan(cRank.score);
	});
});

describe("local rankings storage and backup integration", () => {
	it("sorts recorded runs by score descending and caps at 25 entries", () => {
		const storage = new MemoryStorage();
		for (let index = 0; index < MAX_RANKING_ENTRIES + 5; index += 1) {
			recordLeaderboardRun(storage, {
				id: `level-${index}`,
				label: `Level ${index}`,
				difficulty: "normal",
				score: 1_000 + index * 50,
				rank: "A",
				elapsedSeconds: 15,
				perfectClear: true,
				livesMode: false,
				recordedAt: `2026-12-08T10:${String(index).padStart(2, "0")}:00.000Z`,
			});
		}

		const entries = readLeaderboardEntries(storage);
		expect(entries).toHaveLength(MAX_RANKING_ENTRIES);
		expect(entries[0]?.score).toBe(1_000 + (MAX_RANKING_ENTRIES + 4) * 50);
		expect(entries.at(-1)?.score).toBe(1_000 + 5 * 50);
	});

	it("round-trips and merges rankings through progress export and import", () => {
		const source = new MemoryStorage();
		recordLeaderboardRun(source, {
			id: "seed:abc",
			label: "Daily 2026-12-08",
			difficulty: "hard",
			score: 3_200,
			rank: "S",
			elapsedSeconds: 12.4,
			perfectClear: true,
			livesMode: true,
			recordedAt: "2026-12-08T10:00:00.000Z",
			dailyDate: "2026-12-08",
		});

		const destination = new MemoryStorage();
		recordLeaderboardRun(destination, {
			id: "level-001",
			label: "001 · Moss Trail",
			difficulty: "easy",
			score: 2_100,
			rank: "A",
			elapsedSeconds: 18.2,
			perfectClear: false,
			livesMode: false,
			recordedAt: "2026-12-08T09:00:00.000Z",
		});

		importProgress(destination, createProgressExport(source), "merge");
		const merged = readLeaderboardEntries(destination);
		expect(merged.map((entry) => entry.score)).toEqual([3_200, 2_100]);

		expect(() =>
			importProgress(
				destination,
				JSON.stringify({
					schemaVersion: 1,
					entries: { [RANKINGS_STORAGE_KEY]: JSON.stringify([{ bad: true }]) },
				}),
				"replace",
			),
		).toThrow("invalid entry");
	});
});
