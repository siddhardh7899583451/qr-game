import { describe, expect, it } from "vitest";
import { createDailyChallengeSeed } from "../src/game/gameState";
import { resolveInitialLevel } from "../src/game/initialLevel";

const fixedDate = new Date("2026-12-08T10:00:00Z");
const dailySeed = createDailyChallengeSeed(fixedDate);

describe("initial level URL resolution", () => {
	it("starts today's UTC Daily Challenge when no seed is in the URL", async () => {
		const resolved = await resolveInitialLevel("", fixedDate);

		expect(resolved.seed.text).toBe(dailySeed);
		expect(resolved.level.difficulty).toBe("normal");
		expect(resolved.level.dailyChallengeDate).toBe("2026-12-08");
		expect(resolved.fallbackMessage).toBeUndefined();
	});

	it("keeps the Daily Challenge date on a matching share URL", async () => {
		const query = new URLSearchParams({ seed: dailySeed, difficulty: "hard" });
		const resolved = await resolveInitialLevel(`?${query}`, fixedDate);

		expect(resolved.level.dailyChallengeDate).toBe("2026-12-08");
		expect(resolved.level.difficulty).toBe("hard");
	});

	it("uses a supported difficulty from the URL for the generated level", async () => {
		const resolved = await resolveInitialLevel(
			"?seed=shared-seed&difficulty=expert",
			fixedDate,
		);

		expect(resolved.level.difficulty).toBe("expert");
		expect(resolved.fallbackMessage).toBeUndefined();
	});

	it("accepts Nightmare as a supported URL difficulty", async () => {
		const resolved = await resolveInitialLevel(
			"?seed=shared-seed&difficulty=nightmare",
			fixedDate,
		);

		expect(resolved.level.difficulty).toBe("nightmare");
		expect(resolved.level.livesMode).toBe(false);
		expect(resolved.fallbackMessage).toBeUndefined();
	});

	it("enables optional lives mode only when mode=lives is specified", async () => {
		const withLives = await resolveInitialLevel(
			"?seed=shared-seed&mode=lives",
			fixedDate,
		);
		const withoutLives = await resolveInitialLevel(
			"?seed=shared-seed&mode=unlimited",
			fixedDate,
		);

		expect(withLives.level.livesMode).toBe(true);
		expect(withoutLives.level.livesMode).toBe(false);
	});

	it.each(["unknown", "EXPERT", "expert\u0000"])(
		"reports an unsupported URL difficulty and continues with Normal (%s)",
		async (difficulty) => {
			const query = new URLSearchParams({ difficulty }).toString();
			const resolved = await resolveInitialLevel(`?${query}`, fixedDate);

			expect(resolved.level.difficulty).toBe("normal");
			expect(resolved.fallbackMessage).toContain("Unknown difficulty");
			expect(resolved.fallbackMessage).toContain("Normal selected");
		},
	);

	it("sanitizes and uses a safe seed from the URL", async () => {
		const resolved = await resolveInitialLevel("?seed=trail%00seed", fixedDate);

		expect(resolved.seed.text).toBe("trailseed");
		expect(resolved.fallbackMessage).toBeUndefined();
	});

	it("falls back to the daily level for an oversized URL seed", async () => {
		const query = new URLSearchParams({ seed: "x".repeat(2_954) }).toString();
		const resolved = await resolveInitialLevel(`?${query}`, fixedDate);

		expect(resolved.seed.text).toBe(dailySeed);
		expect(resolved.fallbackMessage).toContain("URL seed ignored");
	});

	it.each(["javascript:alert(1)", "<img src=x onerror=alert(1)>"])(
		"rejects an unsafe deep-link seed and falls back to daily (%s)",
		async (seed) => {
			const query = new URLSearchParams({ seed }).toString();
			const resolved = await resolveInitialLevel(`?${query}`, fixedDate);

			expect(resolved.seed.text).toBe(dailySeed);
			expect(resolved.fallbackMessage).toContain("today's Daily Challenge");
		},
	);
});
