import { describe, expect, it } from "vitest";
import {
	createEmptyProgressProfile,
	createProgressExport,
	getDailyStreaks,
	importProgress,
	PROGRESS_STORAGE_KEY,
	readProgressProfile,
	recordCoinCollected,
	recordGameStarted,
	recordLevelCompletion,
	recordPlaytime,
	recordQrScan,
} from "../src/game/progress";

class MemoryStorage implements Storage {
	private readonly values = new Map<string, string>();
	public failAfterWrites: number | undefined;
	public failNextWrite = false;
	private writes = 0;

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
		if (this.failNextWrite) {
			this.failNextWrite = false;
			throw new Error("quota exceeded");
		}
		this.writes += 1;
		if (
			this.failAfterWrites !== undefined &&
			this.writes > this.failAfterWrites
		) {
			throw new Error("quota exceeded");
		}
		this.values.set(key, value);
	}
}

function exportWith(entries: Record<string, string>): string {
	return JSON.stringify({ schemaVersion: 1, entries });
}

describe("progress records and achievements", () => {
	it("records completed play and unlocks achievements from satisfied conditions", () => {
		const storage = new MemoryStorage();
		recordGameStarted(storage);
		for (let count = 0; count < 5; count += 1) recordCoinCollected(storage);
		const first = recordLevelCompletion(storage, {
			difficulty: "nightmare",
			biome: "Mosswood",
			elapsedSeconds: 42.5,
			perfectClear: true,
			campaignLevelId: "level-001",
			dailyDate: "2026-12-08",
		});

		expect(first).toContain("first-clear");
		expect(first).toContain("first-perfect");
		expect(first).toContain("nightmare-first");
		expect(readProgressProfile(storage)).toMatchObject({
			gamesPlayed: 1,
			levelsCompleted: 1,
			perfectClears: 1,
			totalCoins: 5,
			totalPlaytimeSeconds: 0,
			bestCompletionTimeSeconds: 42.5,
			nightmareClears: 1,
			campaignLevelIds: ["level-001"],
		});
		recordPlaytime(storage, 42.5);
		expect(readProgressProfile(storage).totalPlaytimeSeconds).toBe(42.5);
	});

	it("unlocks the QR achievement only after five successful decodes are recorded", () => {
		const storage = new MemoryStorage();
		for (let count = 0; count < 4; count += 1) {
			expect(recordQrScan(storage)).not.toContain("qr-scans-5");
		}
		expect(recordQrScan(storage)).toContain("qr-scans-5");
	});

	it("unlocks the coin milestone when the hundredth coin is collected", () => {
		const storage = new MemoryStorage();
		for (let count = 0; count < 99; count += 1) recordCoinCollected(storage);
		expect(readProgressProfile(storage).unlockedAchievements).not.toContain(
			"coins-100",
		);
		expect(recordCoinCollected(storage)).toContain("coins-100");
	});

	it("calculates current and longest streaks from distinct consecutive UTC dates", () => {
		expect(
			getDailyStreaks(
				["2026-12-01", "2026-12-02", "2026-12-02", "2026-12-04", "2026-12-05"],
				"2026-12-06",
			),
		).toEqual({ current: 2, longest: 2 });
		expect(getDailyStreaks(["2026-12-01"], "2026-12-08")).toEqual({
			current: 0,
			longest: 1,
		});
	});

	it("unlocks streak and campaign achievements only after their real thresholds", () => {
		const dailyStorage = new MemoryStorage();
		let streakAchievementEarned = false;
		for (let offset = 0; offset < 7; offset += 1) {
			const date = new Date(Date.UTC(2026, 11, 1 + offset))
				.toISOString()
				.slice(0, 10);
			recordGameStarted(dailyStorage);
			const newlyEarned = recordLevelCompletion(dailyStorage, {
				difficulty: "easy",
				biome: "Tidal",
				elapsedSeconds: 10,
				perfectClear: false,
				dailyDate: date,
			});
			if (offset < 6) expect(newlyEarned).not.toContain("daily-7");
			streakAchievementEarned ||= newlyEarned.includes("daily-7");
		}
		expect(streakAchievementEarned).toBe(true);

		const campaignStorage = new MemoryStorage();
		let campaignAchievementEarned = false;
		for (let index = 1; index <= 100; index += 1) {
			const campaignLevelId = `level-${index.toString().padStart(3, "0")}`;
			recordGameStarted(campaignStorage);
			const newlyEarned = recordLevelCompletion(campaignStorage, {
				difficulty: "normal",
				biome: "Ember",
				elapsedSeconds: 20,
				perfectClear: false,
				campaignLevelId,
			});
			if (index < 100) expect(newlyEarned).not.toContain("campaign-100");
			campaignAchievementEarned ||= newlyEarned.includes("campaign-100");
		}
		expect(campaignAchievementEarned).toBe(true);
	});
});

describe("progress export and import", () => {
	it("exports app progress and merges best times without overwriting a better result", () => {
		const storage = new MemoryStorage();
		storage.setItem("qr-game-best-abc-normal", "25");
		storage.setItem("keep-me", "unrelated");
		const exported = createProgressExport(storage);
		storage.setItem("qr-game-best-abc-normal", "30");
		storage.setItem("qr-game-perfect-abc-normal", "true");
		importProgress(storage, exported, "merge");

		expect(storage.getItem("qr-game-best-abc-normal")).toBe("25");
		expect(storage.getItem("qr-game-perfect-abc-normal")).toBe("true");
		expect(storage.getItem("keep-me")).toBe("unrelated");
	});

	it("round-trips campaign best time and perfect-clear records", () => {
		const source = new MemoryStorage();
		source.setItem("qr-game-best-level-level-050-hard", "32.5");
		source.setItem("qr-game-perfect-level-level-050-hard", "true");
		const destination = new MemoryStorage();

		importProgress(destination, createProgressExport(source), "replace");
		expect(destination.getItem("qr-game-best-level-level-050-hard")).toBe(
			"32.5",
		);
		expect(destination.getItem("qr-game-perfect-level-level-050-hard")).toBe(
			"true",
		);
	});

	it("validates the whole file before replacing data", () => {
		const storage = new MemoryStorage();
		storage.setItem("qr-game-best-abc-normal", "20");
		const before = createProgressExport(storage);

		expect(() =>
			importProgress(
				storage,
				exportWith({ "qr-game-best-abc-normal": "not-a-time" }),
				"replace",
			),
		).toThrow("invalid entry");
		expect(createProgressExport(storage)).toBe(before);
		expect(() => importProgress(storage, "{", "replace")).toThrow("valid JSON");
		expect(() =>
			importProgress(
				storage,
				exportWith({
					"qr-game-profile-v1": JSON.stringify(createEmptyProgressProfile()),
				}),
				"replace",
			),
		).not.toThrow();
	});

	it("restores existing progress if a storage write fails during replacement", () => {
		const storage = new MemoryStorage();
		storage.setItem("qr-game-best-abc-normal", "20");
		storage.failNextWrite = true;
		const incoming = exportWith({ "qr-game-perfect-abc-normal": "true" });

		expect(() => importProgress(storage, incoming, "replace")).toThrow(
			"existing progress was restored",
		);
		expect(storage.getItem("qr-game-best-abc-normal")).toBe("20");
		expect(storage.getItem("qr-game-perfect-abc-normal")).toBeNull();
	});

	it("rejects achievement claims unsupported by imported statistics", () => {
		const storage = new MemoryStorage();
		const profile = createEmptyProgressProfile();
		profile.unlockedAchievements = ["campaign-100"];
		expect(() =>
			importProgress(
				storage,
				exportWith({ [PROGRESS_STORAGE_KEY]: JSON.stringify(profile) }),
				"replace",
			),
		).toThrow("invalid entry");
		expect(storage.length).toBe(0);
	});

	it("unlocks achievements supported by imported statistics after confirmation", () => {
		const storage = new MemoryStorage();
		const profile = createEmptyProgressProfile();
		profile.gamesPlayed = 100;
		profile.levelsCompleted = 100;
		profile.campaignLevelIds = Array.from(
			{ length: 100 },
			(_, index) => `level-${(index + 1).toString().padStart(3, "0")}`,
		);
		const unlocked = importProgress(
			storage,
			exportWith({ [PROGRESS_STORAGE_KEY]: JSON.stringify(profile) }),
			"replace",
		);

		expect(unlocked).toContain("campaign-100");
		expect(readProgressProfile(storage).unlockedAchievements).toContain(
			"campaign-100",
		);
	});
});
