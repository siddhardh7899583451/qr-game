import Phaser from "phaser";
import type { GeneratedLevel } from "../generator/levelGenerator";
import type { GridPosition } from "../generator/solvability";
import {
	applyHazardHit,
	createHazardRespawnState,
	DEFAULT_LIVES,
	getBestTimeStorageKey,
	readBestTimeSeconds,
	readPerfectClear as readStoredPerfectClear,
	savePerfectClear as saveStoredPerfectClear,
} from "./gameState";
import {
	isSupportedBiome,
	recordCoinCollected,
	recordGameStarted,
	recordLevelCompletion,
	recordPlaytime,
} from "./progress";
import { calculateLevelScore, type RankGrade } from "./scoring";

type Direction = "up" | "down" | "left" | "right";

type EnemyPatrol = {
	sprite: Phaser.GameObjects.Image;
	route: GridPosition[];
	targetIndex: number;
	direction: 1 | -1;
	animationTime: number;
};

type HudUpdate = {
	hashHex: string;
	campaignLevelId?: string;
	dailyChallengeDate?: string;
	difficulty: GeneratedLevel["difficulty"];
	elapsedSeconds: number;
	coinsCollected: number;
	coinTotal: number;
	moves: number;
	bestTimeSeconds: number | undefined;
	completed: boolean;
	perfectClear: boolean;
	failed: boolean;
	livesRemaining?: number;
	score?: number;
	rank?: RankGrade;
};

const TILE_SIZE = 24;
const PLAYER_SPEED = 150;
const PLAYER_ACCELERATION = 1_000;
const PLAYER_DRAG = 1_250;
const ENEMY_SPEED = 34;

export class MainScene extends Phaser.Scene {
	private pendingLevel: GeneratedLevel | undefined;
	private player: Phaser.Physics.Arcade.Sprite | undefined;
	private level: GeneratedLevel | undefined;
	private coins: Phaser.GameObjects.Arc[] = [];
	private enemies: EnemyPatrol[] = [];
	private readonly heldDirections = new Set<Direction>();
	private keys: Record<Direction, Phaser.Input.Keyboard.Key[]> | undefined;
	private elapsedSeconds = 0;
	private hudUpdateElapsed = 0;
	private playtimePersistElapsed = 0;
	private persistedElapsedSeconds = 0;
	private coinsCollected = 0;
	private moves = 0;
	private lastMoveDirection = "";
	private bestTimeSeconds: number | undefined;
	private invulnerabilityMs = 0;
	private completed = false;
	private perfectClear = false;
	private failed = false;
	private livesRemaining: number | undefined;
	private runScore: number | undefined;
	private runRank: RankGrade | undefined;
	private paused = false;
	private muted = false;
	private audioContext: AudioContext | undefined;

	public constructor() {
		super({ key: "MainScene" });
	}

	public init(data: { level?: GeneratedLevel } = {}): void {
		this.pendingLevel = data.level;
	}

	public create(): void {
		this.input.keyboard?.addCapture("W,A,S,D,UP,DOWN,LEFT,RIGHT");
		if (this.input.keyboard) {
			this.keys = {
				up: [
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
				],
				down: [
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
				],
				left: [
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
				],
				right: [
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
					this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
				],
			};
		}
		window.addEventListener("qr-level", this.handleNewLevel);
		window.addEventListener("qr-control", this.handleControl);
		window.addEventListener("qr-audio-mute", this.handleAudioMute);
		window.addEventListener("qr-pause-toggle", this.handlePauseToggle);
		document.addEventListener("visibilitychange", this.handleVisibilityChange);
		window.addEventListener("blur", this.handleInputBlur);
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown, this);
		window.dispatchEvent(new Event("qr-scene-ready"));
		this.emitAudioState();

		if (this.pendingLevel) {
			this.loadLevel(this.pendingLevel);
		} else {
			this.cameras.main.setBackgroundColor("#18181b");
		}
	}

	public update(_time: number, delta: number): void {
		if (
			document.hidden ||
			!this.level ||
			!this.player ||
			this.completed ||
			this.paused
		) {
			return;
		}
		// Avoid a large movement/timer jump after a stalled frame or background tab.
		delta = Math.min(delta, 100);

		this.elapsedSeconds += delta / 1000;
		this.hudUpdateElapsed += delta;
		this.invulnerabilityMs = Math.max(0, this.invulnerabilityMs - delta);
		this.player.setAlpha(
			this.invulnerabilityMs > 0 &&
				Math.floor(this.invulnerabilityMs / 100) % 2 === 0
				? 0.35
				: 1,
		);
		this.updatePlayerVelocity();
		this.updateEntities(delta);

		if (this.hudUpdateElapsed >= 250) {
			this.hudUpdateElapsed = 0;
			this.emitHudUpdate();
		}
		this.playtimePersistElapsed += delta;
		if (this.playtimePersistElapsed >= 5_000) {
			this.playtimePersistElapsed = 0;
			this.persistPlaytime();
		}
	}

	private readonly handleNewLevel = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const level = event.detail as GeneratedLevel;
		this.scene.restart({ level });
	};

	private readonly handleControl = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { direction?: string; pressed?: boolean };
		const direction = detail.direction;
		if (
			direction !== "up" &&
			direction !== "down" &&
			direction !== "left" &&
			direction !== "right"
		) {
			return;
		}
		if (detail.pressed) {
			this.heldDirections.add(direction);
		} else {
			this.heldDirections.delete(direction);
		}
	};

	private readonly handleShutdown = (): void => {
		this.persistPlaytime();
		window.removeEventListener("qr-level", this.handleNewLevel);
		window.removeEventListener("qr-control", this.handleControl);
		window.removeEventListener("qr-audio-mute", this.handleAudioMute);
		window.removeEventListener("qr-pause-toggle", this.handlePauseToggle);
		document.removeEventListener(
			"visibilitychange",
			this.handleVisibilityChange,
		);
		window.removeEventListener("blur", this.handleInputBlur);
		this.heldDirections.clear();
		const context = this.audioContext;
		this.audioContext = undefined;
		if (context && context.state !== "closed") {
			void context
				.close()
				.catch((error: unknown) => this.emitAudioError(error));
		}
	};

	private readonly handleVisibilityChange = (): void => {
		if (document.hidden) {
			this.handleInputBlur();
		}
	};

	private readonly handleInputBlur = (): void => {
		this.heldDirections.clear();
		this.lastMoveDirection = "";
		for (const keys of Object.values(this.keys ?? {})) {
			for (const key of keys) {
				key.reset();
			}
		}
		if (this.player?.active && this.player.body) {
			this.player.setAcceleration(0, 0).setVelocity(0, 0);
		}
	};

	private readonly handleAudioMute = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { muted?: unknown };
		if (typeof detail.muted !== "boolean") {
			return;
		}
		this.muted = detail.muted;
		this.emitAudioState();
	};

	private readonly handlePauseToggle = (event: Event): void => {
		if (!(event instanceof CustomEvent) || this.completed) {
			return;
		}
		const detail = event.detail as { paused?: unknown };
		const nextPaused =
			typeof detail.paused === "boolean" ? detail.paused : !this.paused;
		if (nextPaused === this.paused) {
			return;
		}
		this.paused = nextPaused;
		if (this.paused) {
			this.handleInputBlur();
			this.physics.world.pause();
			this.emitAnnouncement("Game paused.");
		} else {
			this.physics.world.resume();
			this.emitAnnouncement("Game resumed.");
		}
		this.emitPauseState();
	};

	private loadLevel(level: GeneratedLevel): void {
		this.level = level;
		try {
			recordGameStarted(window.localStorage);
			this.emitProgressUpdate([]);
		} catch (error) {
			this.emitGameError(
				error instanceof Error
					? `Game statistics could not be saved: ${error.message}`
					: "Game statistics could not be saved.",
			);
		}
		this.elapsedSeconds = 0;
		this.hudUpdateElapsed = 0;
		this.playtimePersistElapsed = 0;
		this.persistedElapsedSeconds = 0;
		this.coinsCollected = 0;
		this.moves = 0;
		this.lastMoveDirection = "";
		this.bestTimeSeconds = this.readBestTime(
			level.hashHex,
			level.difficulty,
			level.campaignLevelId,
		);
		this.perfectClear = this.readPerfectClear(
			level.hashHex,
			level.difficulty,
			level.campaignLevelId,
		);
		this.invulnerabilityMs = 0;
		this.completed = false;
		this.failed = false;
		this.runScore = undefined;
		this.runRank = undefined;
		this.paused = false;
		this.physics.world.resume();
		this.emitPauseState();
		this.livesRemaining = level.livesMode ? DEFAULT_LIVES : undefined;
		this.coins = [];
		this.enemies = [];

		const mapData = level.walls.map((row) =>
			row.map((isWall) => (isWall ? 1 : 2)),
		);
		const map = this.make.tilemap({
			data: mapData,
			tileWidth: TILE_SIZE,
			tileHeight: TILE_SIZE,
		});
		const tilesetKey = `qr-tiles-${level.palette.name}`;
		if (!this.textures.exists(tilesetKey)) {
			const texture = this.textures.createCanvas(
				tilesetKey,
				TILE_SIZE * 2,
				TILE_SIZE,
			);
			if (!texture) {
				throw new Error("Unable to create level tile texture");
			}
			const context = texture.getContext();
			context.fillStyle = `#${level.palette.wall.toString(16).padStart(6, "0")}`;
			context.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
			context.fillStyle = `#${level.palette.floor.toString(16).padStart(6, "0")}`;
			context.fillRect(TILE_SIZE, 0, TILE_SIZE, TILE_SIZE);
			texture.refresh();
		}
		const tileset = map.addTilesetImage(
			tilesetKey,
			tilesetKey,
			TILE_SIZE,
			TILE_SIZE,
			0,
			0,
			1,
		);
		if (!tileset) {
			throw new Error("Unable to create the QR level tileset");
		}
		const layer = map.createLayer(0, tileset, 0, 0);
		if (!layer) {
			throw new Error("Unable to create the QR level tilemap");
		}
		layer.setCollision(1);
		const mapWidth = (level.walls[0]?.length ?? 0) * TILE_SIZE;
		const mapHeight = level.walls.length * TILE_SIZE;
		this.physics.world.setBounds(0, 0, mapWidth, mapHeight);
		this.cameras.main.setBackgroundColor(
			`#${level.palette.background.toString(16).padStart(6, "0")}`,
		);
		this.cameras.main.setBounds(0, 0, mapWidth, mapHeight);
		this.cameras.main.centerOn(mapWidth / 2, mapHeight / 2);
		this.cameras.main.setZoom(
			Math.min(this.scale.width / mapWidth, this.scale.height / mapHeight, 1),
		);

		this.drawGoal(level.goal, level.palette.goal);
		for (const position of level.coins) {
			this.coins.push(
				this.add
					.circle(
						this.tileCenter(position).x,
						this.tileCenter(position).y,
						TILE_SIZE * 0.22,
						level.palette.coin,
					)
					.setStrokeStyle(2, 0xffffff),
			);
		}
		for (const position of level.hazards) {
			const center = this.tileCenter(position);
			const sprite = this.add
				.image(center.x, center.y, this.createBombTexture(level.palette.hazard))
				.setDisplaySize(TILE_SIZE * 0.78, TILE_SIZE * 0.78);
			const route = this.createEnemyPatrol(position, level.walls);
			const originIndex = route.findIndex(
				(tile) => tile.row === position.row && tile.col === position.col,
			);
			const direction: 1 | -1 = originIndex === route.length - 1 ? -1 : 1;
			this.enemies.push({
				sprite,
				route,
				targetIndex: originIndex + direction,
				direction,
				animationTime: (position.row * 31 + position.col * 17) % 1_000,
			});
		}

		const spawn = this.tileCenter(level.spawn);
		this.player = this.physics.add.sprite(
			spawn.x,
			spawn.y,
			this.createPlayerTexture(),
		);
		this.player.setDisplaySize(TILE_SIZE * 0.86, TILE_SIZE * 0.86);
		const playerBody = this.player.body;
		if (!playerBody) {
			throw new Error("Unable to initialize the player physics body");
		}
		playerBody.setSize(TILE_SIZE * 0.7, TILE_SIZE * 0.7);
		playerBody.setOffset(TILE_SIZE * 0.15, TILE_SIZE * 0.15);
		this.player.setDrag(PLAYER_DRAG);
		this.player.setMaxVelocity(PLAYER_SPEED);
		this.player.setCollideWorldBounds(true);
		this.physics.add.collider(this.player, layer);
		this.emitHudUpdate();
	}

	private createPlayerTexture(): string {
		const key = "qr-player-chomper";
		if (!this.textures.exists(key)) {
			const graphics = this.make.graphics({ x: 0, y: 0 });
			const center = TILE_SIZE / 2;
			graphics.fillStyle(0xffd43b);
			graphics.fillCircle(center, center, TILE_SIZE * 0.4);
			graphics.lineStyle(2, 0xffffff);
			graphics.strokeCircle(center, center, TILE_SIZE * 0.4);
			graphics.fillStyle(0x18202a);
			graphics.fillTriangle(
				center,
				center,
				center + TILE_SIZE * 0.43,
				center - TILE_SIZE * 0.2,
				center + TILE_SIZE * 0.43,
				center + TILE_SIZE * 0.2,
			);
			graphics.fillStyle(0xffffff);
			graphics.fillCircle(center - 1, center - TILE_SIZE * 0.2, 2.5);
			graphics.fillStyle(0x18202a);
			graphics.fillCircle(center, center - TILE_SIZE * 0.2, 1.2);
			graphics.generateTexture(key, TILE_SIZE, TILE_SIZE);
			graphics.destroy();
		}
		return key;
	}

	private createBombTexture(color: number): string {
		const key = `qr-bomb-${color.toString(16)}`;
		if (!this.textures.exists(key)) {
			const graphics = this.make.graphics({ x: 0, y: 0 });
			const center = TILE_SIZE / 2;
			graphics.fillStyle(0x171820);
			graphics.fillCircle(center, center + 1, TILE_SIZE * 0.32);
			graphics.lineStyle(2, color);
			graphics.strokeCircle(center, center + 1, TILE_SIZE * 0.32);
			graphics.lineStyle(3, 0xffc857);
			graphics.lineBetween(center + 4, center - 6, center + 8, center - 10);
			graphics.fillStyle(0xffed8a);
			graphics.fillCircle(center + 9, center - 10, 2);
			graphics.generateTexture(key, TILE_SIZE, TILE_SIZE);
			graphics.destroy();
		}
		return key;
	}

	private createEnemyPatrol(
		position: GridPosition,
		walls: GeneratedLevel["walls"],
	): GridPosition[] {
		const countTiles = (rowStep: number, colStep: number): number => {
			let count = 1;
			for (const direction of [-1, 1]) {
				let row = position.row + rowStep * direction;
				let col = position.col + colStep * direction;
				while (walls[row]?.[col] === false) {
					count += 1;
					row += rowStep * direction;
					col += colStep * direction;
				}
			}
			return count;
		};
		const horizontal = countTiles(0, 1) >= countTiles(1, 0);
		const rowStep = horizontal ? 0 : 1;
		const colStep = horizontal ? 1 : 0;
		let firstRow = position.row;
		let firstCol = position.col;
		while (walls[firstRow - rowStep]?.[firstCol - colStep] === false) {
			firstRow -= rowStep;
			firstCol -= colStep;
		}
		const route: GridPosition[] = [];
		let row = firstRow;
		let col = firstCol;
		while (walls[row]?.[col] === false) {
			route.push({ row, col });
			row += rowStep;
			col += colStep;
		}
		if (route.length === 1) {
			const startKey = `${position.row}:${position.col}`;
			const queue: GridPosition[] = [position];
			const parents = new Map<string, GridPosition | undefined>([
				[startKey, undefined],
			]);
			let endpoint: GridPosition | undefined;

			for (let index = 0; index < queue.length; index += 1) {
				const current = queue[index];
				if (!current) {
					continue;
				}
				if (current.row !== position.row || current.col !== position.col) {
					endpoint = current;
					break;
				}
				for (const neighbor of [
					{ row: current.row - 1, col: current.col },
					{ row: current.row, col: current.col - 1 },
					{ row: current.row, col: current.col + 1 },
					{ row: current.row + 1, col: current.col },
				]) {
					const key = `${neighbor.row}:${neighbor.col}`;
					if (
						walls[neighbor.row]?.[neighbor.col] === false &&
						!parents.has(key)
					) {
						parents.set(key, current);
						queue.push(neighbor);
					}
				}
			}

			if (endpoint) {
				const fallbackRoute: GridPosition[] = [];
				let current: GridPosition | undefined = endpoint;
				while (current) {
					fallbackRoute.push(current);
					current = parents.get(`${current.row}:${current.col}`);
				}
				return fallbackRoute.reverse();
			}
		}
		return route;
	}

	private drawGoal(position: GridPosition, color: number): void {
		const center = this.tileCenter(position);
		this.add.rectangle(
			center.x - TILE_SIZE * 0.2,
			center.y,
			TILE_SIZE * 0.1,
			TILE_SIZE * 0.75,
			0xf4f4f5,
		);
		this.add.rectangle(
			center.x + TILE_SIZE * 0.13,
			center.y - TILE_SIZE * 0.22,
			TILE_SIZE * 0.55,
			TILE_SIZE * 0.3,
			color,
		);
	}

	private tileCenter(position: GridPosition): { x: number; y: number } {
		return {
			x: position.col * TILE_SIZE + TILE_SIZE / 2,
			y: position.row * TILE_SIZE + TILE_SIZE / 2,
		};
	}

	private updatePlayerVelocity(): void {
		if (!this.player || !this.keys) {
			return;
		}
		let horizontal =
			Number(
				this.keys.right.some((key) => key.isDown) ||
					this.heldDirections.has("right"),
			) -
			Number(
				this.keys.left.some((key) => key.isDown) ||
					this.heldDirections.has("left"),
			);
		let vertical =
			Number(
				this.keys.down.some((key) => key.isDown) ||
					this.heldDirections.has("down"),
			) -
			Number(
				this.keys.up.some((key) => key.isDown) || this.heldDirections.has("up"),
			);
		if (horizontal !== 0 && vertical !== 0) {
			horizontal *= Math.SQRT1_2;
			vertical *= Math.SQRT1_2;
		}
		const direction =
			horizontal === 0 && vertical === 0 ? "" : `${horizontal},${vertical}`;
		if (direction.length > 0 && direction !== this.lastMoveDirection) {
			this.moves += 1;
		}
		this.lastMoveDirection = direction;
		this.player.setAcceleration(
			horizontal * PLAYER_ACCELERATION,
			vertical * PLAYER_ACCELERATION,
		);
		const velocity = this.player.body?.velocity;
		const useVelocity = velocity !== undefined && velocity.length() > 5;
		const facingX = useVelocity ? (velocity?.x ?? horizontal) : horizontal;
		const facingY = useVelocity ? (velocity?.y ?? vertical) : vertical;
		if (facingX !== 0 || facingY !== 0) {
			this.player.setRotation(Math.atan2(facingY, facingX));
		}
	}

	private updateEnemies(delta: number): void {
		for (const enemy of this.enemies) {
			enemy.animationTime += delta;
			const pulse = 0.98 + Math.sin(enemy.animationTime / 180) * 0.025;
			enemy.sprite.setDisplaySize(
				TILE_SIZE * 0.78 * pulse,
				TILE_SIZE * 0.78 * pulse,
			);
			enemy.sprite.setRotation(Math.sin(enemy.animationTime / 320) * 0.06);
			let distanceRemaining = (ENEMY_SPEED * delta) / 1_000;
			while (distanceRemaining > 0) {
				const target = enemy.route[enemy.targetIndex];
				if (!target) {
					break;
				}
				const center = this.tileCenter(target);
				const distance = Phaser.Math.Distance.Between(
					enemy.sprite.x,
					enemy.sprite.y,
					center.x,
					center.y,
				);
				if (distance <= distanceRemaining) {
					enemy.sprite.setPosition(center.x, center.y);
					distanceRemaining -= distance;
					if (
						enemy.targetIndex === 0 ||
						enemy.targetIndex === enemy.route.length - 1
					) {
						enemy.direction = enemy.direction === 1 ? -1 : 1;
					}
					enemy.targetIndex += enemy.direction;
				} else {
					const angle = Phaser.Math.Angle.Between(
						enemy.sprite.x,
						enemy.sprite.y,
						center.x,
						center.y,
					);
					enemy.sprite.x += Math.cos(angle) * distanceRemaining;
					enemy.sprite.y += Math.sin(angle) * distanceRemaining;
					distanceRemaining = 0;
				}
			}
		}
	}

	private updateEntities(delta: number): void {
		if (!this.level || !this.player) {
			return;
		}
		this.updateEnemies(delta);
		for (let index = this.coins.length - 1; index >= 0; index -= 1) {
			const coin = this.coins[index];
			if (
				coin &&
				Phaser.Math.Distance.Between(
					this.player.x,
					this.player.y,
					coin.x,
					coin.y,
				) <
					TILE_SIZE * 0.48
			) {
				this.burstParticles(coin.x, coin.y, this.level.palette.coin);
				coin.destroy();
				this.coins.splice(index, 1);
				this.coinsCollected += 1;
				try {
					this.emitProgressUpdate(recordCoinCollected(window.localStorage));
				} catch (error) {
					this.emitGameError(
						error instanceof Error
							? `Coin statistics could not be saved: ${error.message}`
							: "Coin statistics could not be saved.",
					);
				}
				this.emitHudUpdate();
				this.playSound("coin");
			}
		}

		if (
			this.invulnerabilityMs === 0 &&
			this.enemies.some((enemy) => {
				return (
					Phaser.Math.Distance.Between(
						this.player?.x ?? 0,
						this.player?.y ?? 0,
						enemy.sprite.x,
						enemy.sprite.y,
					) <
					TILE_SIZE * 0.52
				);
			})
		) {
			this.burstParticles(
				this.player.x,
				this.player.y,
				this.level.palette.hazard,
			);
			this.playSound("hazard");
			const hit = applyHazardHit(this.livesRemaining);
			this.livesRemaining = hit.livesRemaining;
			if (hit.failed) {
				this.failed = true;
				this.completed = true;
				this.player.setVelocity(0, 0);
				this.persistPlaytime();
				this.emitAnnouncement("Hazard hit. Out of lives. Game over.");
				this.emitHudUpdate();
				return;
			}
			const respawn = createHazardRespawnState(this.level.spawn);
			const spawn = this.tileCenter(respawn.spawn);
			this.player.setPosition(spawn.x, spawn.y);
			this.player.setVelocity(0, 0);
			this.invulnerabilityMs = respawn.invulnerabilityMs;
			this.emitAnnouncement(
				hit.livesRemaining === undefined
					? "Hazard hit. Respawned at start."
					: `Hazard hit. ${hit.livesRemaining} of ${DEFAULT_LIVES} lives remaining.`,
			);
			this.emitHudUpdate();
		}

		const goal = this.tileCenter(this.level.goal);
		if (
			Phaser.Math.Distance.Between(
				this.player.x,
				this.player.y,
				goal.x,
				goal.y,
			) <
			TILE_SIZE * 0.5
		) {
			this.burstParticles(goal.x, goal.y, this.level.palette.goal);
			this.completed = true;
			this.failed = false;
			this.perfectClear = this.coinsCollected === this.level.coins.length;
			const scoreResult = calculateLevelScore({
				difficulty: this.level.difficulty,
				elapsedSeconds: this.elapsedSeconds,
				coinsCollected: this.coinsCollected,
				coinTotal: this.level.coins.length,
				moves: this.moves,
				perfectClear: this.perfectClear,
				livesMode: this.level.livesMode,
				livesRemaining: this.livesRemaining,
			});
			this.runScore = scoreResult.score;
			this.runRank = scoreResult.rank;
			this.player.setVelocity(0, 0);
			this.persistPlaytime();
			this.playSound("complete");
			this.saveBestTime(
				this.level.hashHex,
				this.level.difficulty,
				this.level.campaignLevelId,
			);
			if (this.perfectClear) {
				this.savePerfectClear(
					this.level.hashHex,
					this.level.difficulty,
					this.level.campaignLevelId,
				);
			}
			if (isSupportedBiome(this.level.palette.name)) {
				try {
					const newlyEarned = recordLevelCompletion(window.localStorage, {
						difficulty: this.level.difficulty,
						biome: this.level.palette.name,
						elapsedSeconds: this.elapsedSeconds,
						perfectClear: this.perfectClear,
						campaignLevelId: this.level.campaignLevelId,
						dailyDate: this.level.dailyChallengeDate,
					});
					this.emitProgressUpdate(newlyEarned);
				} catch (error) {
					this.emitGameError(
						error instanceof Error
							? `Game statistics could not be saved: ${error.message}`
							: "Game statistics could not be saved.",
					);
				}
			} else {
				this.emitGameError("This level uses an unsupported biome palette.");
			}
			this.emitHudUpdate();
		}
	}

	private createParticleTexture(): string {
		const key = "qr-particle";
		if (!this.textures.exists(key)) {
			const graphics = this.make.graphics({ x: 0, y: 0 });
			graphics.fillStyle(0xffffff);
			graphics.fillCircle(4, 4, 4);
			graphics.generateTexture(key, 8, 8);
			graphics.destroy();
		}
		return key;
	}

	private burstParticles(x: number, y: number, color: number): void {
		const emitter = this.add.particles(x, y, this.createParticleTexture(), {
			emitting: false,
			lifespan: { min: 240, max: 420 },
			speed: { min: 45, max: 150 },
			angle: { min: 0, max: 360 },
			scale: { start: 1, end: 0 },
			quantity: 12,
			tint: color,
			gravityY: 100,
		});
		emitter.setDepth(10);
		emitter.explode(12, x, y);
		this.time.delayedCall(500, () => emitter.destroy());
	}

	private readBestTime(
		hashHex: string,
		difficulty: GeneratedLevel["difficulty"],
		campaignLevelId?: string,
	): number | undefined {
		try {
			return readBestTimeSeconds(
				window.localStorage,
				hashHex,
				difficulty,
				campaignLevelId,
			);
		} catch (error) {
			this.emitGameError(
				error instanceof Error
					? `Best time could not be loaded: ${error.message}`
					: "Best time could not be loaded.",
			);
			return undefined;
		}
	}

	private saveBestTime(
		hashHex: string,
		difficulty: GeneratedLevel["difficulty"],
		campaignLevelId?: string,
	): void {
		if (
			this.bestTimeSeconds !== undefined &&
			this.bestTimeSeconds <= this.elapsedSeconds
		) {
			return;
		}
		this.bestTimeSeconds = this.elapsedSeconds;
		try {
			window.localStorage.setItem(
				getBestTimeStorageKey(hashHex, difficulty, campaignLevelId),
				this.elapsedSeconds.toFixed(3),
			);
		} catch (error) {
			this.emitGameError(
				error instanceof Error
					? `Best time could not be saved: ${error.message}`
					: "Best time could not be saved.",
			);
		}
	}

	private readPerfectClear(
		hashHex: string,
		difficulty: GeneratedLevel["difficulty"],
		campaignLevelId?: string,
	): boolean {
		try {
			return readStoredPerfectClear(
				window.localStorage,
				hashHex,
				difficulty,
				campaignLevelId,
			);
		} catch {
			return false;
		}
	}

	private savePerfectClear(
		hashHex: string,
		difficulty: GeneratedLevel["difficulty"],
		campaignLevelId?: string,
	): void {
		try {
			saveStoredPerfectClear(
				window.localStorage,
				hashHex,
				difficulty,
				campaignLevelId,
			);
		} catch (error) {
			this.emitGameError(
				error instanceof Error
					? `Perfect clear could not be saved: ${error.message}`
					: "Perfect clear could not be saved.",
			);
		}
	}

	private playSound(kind: "coin" | "hazard" | "complete"): void {
		if (this.muted) {
			return;
		}
		try {
			this.audioContext ??= new AudioContext();
			const context = this.audioContext;
			const playTone = (): void => {
				if (this.muted || context.state !== "running") {
					return;
				}
				const settings = {
					coin: { start: 880, end: 1_320, duration: 0.12 },
					hazard: { start: 260, end: 130, duration: 0.2 },
					complete: { start: 660, end: 990, duration: 0.32 },
				}[kind];
				const oscillator = context.createOscillator();
				const gain = context.createGain();
				const now = context.currentTime;
				oscillator.type = "triangle";
				oscillator.frequency.setValueAtTime(settings.start, now);
				oscillator.frequency.exponentialRampToValueAtTime(
					settings.end,
					now + settings.duration,
				);
				gain.gain.setValueAtTime(0.0001, now);
				gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
				gain.gain.exponentialRampToValueAtTime(0.0001, now + settings.duration);
				oscillator.connect(gain);
				gain.connect(context.destination);
				oscillator.start(now);
				oscillator.stop(now + settings.duration);
			};

			if (context.state === "suspended") {
				void context
					.resume()
					.then(playTone)
					.catch((error: unknown) => this.emitAudioError(error));
			} else {
				playTone();
			}
		} catch (error) {
			this.emitAudioError(error);
		}
	}

	private emitAudioState(): void {
		window.dispatchEvent(
			new CustomEvent("qr-audio-state", { detail: { muted: this.muted } }),
		);
	}

	private emitPauseState(): void {
		window.dispatchEvent(
			new CustomEvent("qr-pause-state", { detail: { paused: this.paused } }),
		);
	}

	private emitAudioError(error: unknown): void {
		const message =
			error instanceof Error ? error.message : "Audio playback is unavailable.";
		window.dispatchEvent(
			new CustomEvent("qr-audio-error", { detail: { message } }),
		);
	}

	private emitGameError(message: string): void {
		window.dispatchEvent(
			new CustomEvent("qr-game-error", { detail: { message } }),
		);
	}

	private emitAnnouncement(message: string): void {
		window.dispatchEvent(
			new CustomEvent("qr-game-announce", { detail: { message } }),
		);
	}

	private emitProgressUpdate(achievementIds: readonly string[]): void {
		window.dispatchEvent(
			new CustomEvent("qr-progress-updated", {
				detail: { achievementIds },
			}),
		);
	}

	private persistPlaytime(): void {
		const elapsedDelta = this.elapsedSeconds - this.persistedElapsedSeconds;
		if (!Number.isFinite(elapsedDelta) || elapsedDelta <= 0) return;
		try {
			recordPlaytime(window.localStorage, elapsedDelta);
			this.persistedElapsedSeconds = this.elapsedSeconds;
			this.emitProgressUpdate([]);
		} catch (error) {
			this.emitGameError(
				error instanceof Error
					? `Playtime could not be saved: ${error.message}`
					: "Playtime could not be saved.",
			);
		}
	}

	private emitHudUpdate(): void {
		if (!this.level) {
			return;
		}
		const update: HudUpdate = {
			hashHex: this.level.hashHex,
			campaignLevelId: this.level.campaignLevelId,
			dailyChallengeDate: this.level.dailyChallengeDate,
			difficulty: this.level.difficulty,
			elapsedSeconds: this.elapsedSeconds,
			coinsCollected: this.coinsCollected,
			coinTotal: this.level.coins.length,
			moves: this.moves,
			bestTimeSeconds: this.bestTimeSeconds,
			completed: this.completed,
			perfectClear: this.perfectClear,
			failed: this.failed,
			...(this.level.livesMode ? { livesRemaining: this.livesRemaining } : {}),
			...(this.runScore !== undefined ? { score: this.runScore } : {}),
			...(this.runRank !== undefined ? { rank: this.runRank } : {}),
		};
		window.dispatchEvent(new CustomEvent("qr-game-hud", { detail: update }));
	}
}
