import * as QRCode from "qrcode";
import type { SanitizedQr } from "../security/sanitizeQr";
import { mulberry32 } from "./prng";
import {
	carveOneTileCorridor,
	findPath,
	type Grid,
	type GridPosition,
	getReachablePositions,
	isSolvable,
} from "./solvability";

type BiomePalette = {
	name: string;
	background: number;
	floor: number;
	wall: number;
	hazard: number;
	coin: number;
	player: number;
	goal: number;
};

export const DIFFICULTIES = [
	{ value: "beginner", label: "Beginner", hazardMultiplier: 0 },
	{ value: "easy", label: "Easy", hazardMultiplier: 0.5 },
	{ value: "normal", label: "Normal", hazardMultiplier: 1 },
	{ value: "hard", label: "Hard", hazardMultiplier: 2 },
	{ value: "expert", label: "Expert", hazardMultiplier: 3 },
	{ value: "nightmare", label: "Nightmare", hazardMultiplier: 4 },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number]["value"];
export const DEFAULT_DIFFICULTY: Difficulty = "normal";

export function isDifficulty(value: string | null): value is Difficulty {
	return DIFFICULTIES.some((difficulty) => difficulty.value === value);
}

export type GeneratedLevel = {
	hashHex: string;
	seed: number;
	difficulty: Difficulty;
	walls: Grid;
	spawn: GridPosition;
	goal: GridPosition;
	coins: GridPosition[];
	hazards: GridPosition[];
	palette: BiomePalette;
	campaignLevelId?: string;
	dailyChallengeDate?: string;
	livesMode?: boolean;
};

const palettes: BiomePalette[] = [
	{
		name: "Mosswood",
		background: 0x101a18,
		floor: 0x243b32,
		wall: 0x54745a,
		hazard: 0xe36f51,
		coin: 0xf2cf5b,
		player: 0x9de0ad,
		goal: 0x7de2d1,
	},
	{
		name: "Ember",
		background: 0x201412,
		floor: 0x452a24,
		wall: 0x86513e,
		hazard: 0xff604f,
		coin: 0xffd166,
		player: 0xffa87d,
		goal: 0xffe29a,
	},
	{
		name: "Tidal",
		background: 0x101a26,
		floor: 0x21394a,
		wall: 0x456f84,
		hazard: 0xff6b78,
		coin: 0xffd670,
		player: 0x91e5df,
		goal: 0xb5e7ff,
	},
	{
		name: "Dusk",
		background: 0x191426,
		floor: 0x34284c,
		wall: 0x66568a,
		hazard: 0xff758f,
		coin: 0xffd166,
		player: 0xc7a7ff,
		goal: 0xf0c6ff,
	},
];

function choose<T>(items: readonly T[], random: () => number): T {
	const selected = items[Math.floor(random() * items.length)];
	if (selected === undefined) {
		throw new Error("Cannot choose from an empty collection");
	}
	return selected;
}

function samePosition(left: GridPosition, right: GridPosition): boolean {
	return left.row === right.row && left.col === right.col;
}

function canReachObjectives(
	grid: Grid,
	spawn: GridPosition,
	goal: GridPosition,
	coins: readonly GridPosition[],
): boolean {
	const reachable = new Set(
		getReachablePositions(grid, spawn).map(
			(position) => `${position.row}:${position.col}`,
		),
	);
	return [goal, ...coins].every((position) =>
		reachable.has(`${position.row}:${position.col}`),
	);
}

export function generateLevel(
	sanitized: SanitizedQr,
	difficulty: Difficulty = DEFAULT_DIFFICULTY,
): GeneratedLevel {
	const qr = QRCode.create(sanitized.text, {
		errorCorrectionLevel: "M",
	}).modules;
	const side = qr.size + 2;
	const walls: Grid = Array.from({ length: side }, (_, row) =>
		Array.from({ length: side }, (_, col) => {
			if (row === 0 || col === 0 || row === side - 1 || col === side - 1) {
				return true;
			}
			return qr.get(row - 1, col - 1) !== 0;
		}),
	);

	const random = mulberry32(sanitized.seed);
	const palette = choose(palettes, random);
	const floorTiles: GridPosition[] = [];
	for (let row = 1; row < side - 1; row += 1) {
		for (let col = 1; col < side - 1; col += 1) {
			if (walls[row]?.[col] === false) {
				floorTiles.push({ row, col });
			}
		}
	}
	if (floorTiles.length < 2) {
		throw new Error("QR matrix does not contain enough floor tiles");
	}

	const spawn = choose(floorTiles, random);
	const goal = choose(
		floorTiles.filter((position) => !samePosition(position, spawn)),
		random,
	);
	const solvableWalls = carveOneTileCorridor(walls, spawn, goal);
	if (!isSolvable(solvableWalls, spawn, goal)) {
		throw new Error("Unable to carve a solvable path through the QR level");
	}

	const entityTiles = getReachablePositions(solvableWalls, spawn).filter(
		(position) =>
			!samePosition(position, spawn) && !samePosition(position, goal),
	);
	const coinCount = Math.min(
		5,
		Math.max(1, Math.floor(floorTiles.length / 30)),
	);
	const baseHazardCount = Math.min(4, Math.floor(floorTiles.length / 60));
	const profile = DIFFICULTIES.find((level) => level.value === difficulty);
	if (!profile) {
		throw new RangeError(`Unsupported difficulty: ${difficulty}`);
	}
	const hazardCount = Math.min(
		difficulty === "nightmare" ? 16 : 12,
		Math.floor(baseHazardCount * profile.hazardMultiplier),
	);
	const coins: GridPosition[] = [];
	const hazards: GridPosition[] = [];
	for (let index = 0; index < coinCount && entityTiles.length > 0; index += 1) {
		const selected = choose(entityTiles, random);
		coins.push(selected);
		entityTiles.splice(entityTiles.indexOf(selected), 1);
	}

	const protectedTiles = new Set<string>();
	for (const objective of [goal, ...coins]) {
		const path = findPath(solvableWalls, spawn, objective);
		if (!path) {
			throw new Error("Unable to find a route to every level objective");
		}
		for (const position of path) {
			protectedTiles.add(`${position.row}:${position.col}`);
		}
	}
	const hazardCandidates = entityTiles.filter(
		(position) => !protectedTiles.has(`${position.row}:${position.col}`),
	);
	for (
		let index = 0;
		index < hazardCount && hazardCandidates.length > 0;
		index += 1
	) {
		const selected = choose(hazardCandidates, random);
		hazards.push(selected);
		hazardCandidates.splice(hazardCandidates.indexOf(selected), 1);
	}
	const hazardBlockedWalls = solvableWalls.map((row) => [...row]);
	for (const hazard of hazards) {
		const row = hazardBlockedWalls[hazard.row];
		if (row) {
			row[hazard.col] = true;
		}
	}
	while (!canReachObjectives(hazardBlockedWalls, spawn, goal, coins)) {
		const removed = hazards.pop();
		if (!removed) {
			break;
		}
		const row = hazardBlockedWalls[removed.row];
		if (row) {
			row[removed.col] = false;
		}
	}
	if (!canReachObjectives(hazardBlockedWalls, spawn, goal, coins)) {
		throw new Error("Generated QR level has no route to its objectives");
	}

	return {
		hashHex: sanitized.hashHex,
		seed: sanitized.seed,
		difficulty,
		walls: solvableWalls,
		spawn,
		goal,
		coins,
		hazards,
		palette,
	};
}
