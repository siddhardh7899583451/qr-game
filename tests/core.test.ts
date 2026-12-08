import { describe, expect, it } from "vitest";
import { mulberry32 } from "../src/generator/prng";
import {
	carveOneTileCorridor,
	findPath,
	type Grid,
	isSolvable,
} from "../src/generator/solvability";
import {
	MAX_QR_BYTES,
	sanitizeQr,
	sanitizeQrPayload,
	sha256Hex,
} from "../src/security/sanitizeQr";

describe("QR security", () => {
	it("rejects payloads above the 2,953-byte cap", () => {
		expect(() => sanitizeQrPayload("a".repeat(MAX_QR_BYTES + 1))).toThrow(
			"QR payload exceeds",
		);
	});

	it("strips control characters", () => {
		expect(sanitizeQrPayload("safe\u0000text\u001f")).toBe("safetext");
	});
});

describe("deterministic generation", () => {
	it("produces deterministic SHA-256 values", async () => {
		const bytes = new TextEncoder().encode("hello");
		expect(await sha256Hex(bytes)).toBe(
			"2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
		);
		const first = await sanitizeQr("same-payload");
		const second = await sanitizeQr("same-payload");
		expect(first.hashHex).toBe(second.hashHex);
		expect(first.seed).toBe(second.seed);
	});

	it("produces deterministic mulberry32 output", () => {
		const first = mulberry32(123456789);
		const second = mulberry32(123456789);
		expect([first(), first(), first()]).toEqual([second(), second(), second()]);
	});
});

describe("grid solvability", () => {
	it("returns a valid shortest route through open tiles", () => {
		const grid: Grid = [
			[false, true, false],
			[false, true, false],
			[false, false, false],
		];

		expect(findPath(grid, { row: 0, col: 0 }, { row: 0, col: 2 })).toEqual([
			{ row: 0, col: 0 },
			{ row: 1, col: 0 },
			{ row: 2, col: 0 },
			{ row: 2, col: 1 },
			{ row: 2, col: 2 },
			{ row: 1, col: 2 },
			{ row: 0, col: 2 },
		]);
		expect(findPath(grid, { row: -1, col: 0 }, { row: 0, col: 0 })).toBe(
			undefined,
		);
	});

	it("carves a route through a blocked grid", () => {
		const blocked: Grid = [
			[false, true, false],
			[false, true, false],
			[false, false, false],
		];
		expect(isSolvable(blocked, { row: 0, col: 0 }, { row: 2, col: 2 })).toBe(
			true,
		);

		const fullyBlocked: Grid = [
			[false, true, true],
			[true, true, true],
			[false, false, false],
		];
		const carved = carveOneTileCorridor(
			fullyBlocked,
			{ row: 0, col: 0 },
			{ row: 2, col: 2 },
		);
		expect(isSolvable(carved, { row: 0, col: 0 }, { row: 2, col: 2 })).toBe(
			true,
		);
	});
});
