import jsQR from "jsqr";
import * as QRCode from "qrcode";
import { createDailyChallengeSeed, DEFAULT_LIVES } from "../game/gameState";
import type { ResolvedInitialLevel } from "../game/initialLevel";
import {
	ACHIEVEMENTS,
	type AchievementId,
	createProgressExport,
	getDailyStreaks,
	importProgress,
	MAX_PROGRESS_IMPORT_BYTES,
	readProgressProfile,
	recordQrScan,
} from "../game/progress";
import {
	type RankGrade,
	readLeaderboardEntries,
	recordLeaderboardRun,
} from "../game/scoring";
import type { GeneratedLevel } from "../generator/levelGenerator";
import {
	DEFAULT_DIFFICULTY,
	DIFFICULTIES,
	generateLevel,
	isDifficulty,
} from "../generator/levelGenerator";
import type { DefaultLevel } from "../levels/defaultLevels";
import { sanitizeQr } from "../security/sanitizeQr";
import { createCompletionDialog } from "./CompletionDialog";
import { addDpadControls } from "./DpadControls";
import { LevelBrowser } from "./LevelBrowser";
import {
	createHelpDialog,
	createPauseDialog,
	type HelpDialogElements,
	type PauseDialogElements,
} from "./OverlayDialogs";
import type { QrWorkerResponse } from "./qrWorker";

type BarcodeDetectorLike = {
	detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};

type BarcodeDetectorConstructor = new (options?: {
	formats: string[];
}) => BarcodeDetectorLike;

type DeferredInstallPrompt = Event & {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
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

const presets = ["MOSS-TRAIL-01", "EMBER-VAULT-02", "TIDAL-ORBIT-03"];
const MAX_QR_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_QR_IMAGE_PIXELS = 16_777_216;
export class ScannerOverlay {
	private readonly root: HTMLElement;
	private readonly onLevel: (level: GeneratedLevel) => void;
	private readonly controlsRoot: HTMLElement;
	private readonly video: HTMLVideoElement;
	private readonly canvas: HTMLCanvasElement;
	private readonly context: CanvasRenderingContext2D;
	private readonly input: HTMLInputElement;
	private readonly difficultySelect: HTMLSelectElement;
	private readonly livesModeToggle: HTMLInputElement;
	private readonly imageInput: HTMLInputElement;
	private readonly feedback: HTMLParagraphElement;
	private readonly connectionStatus: HTMLParagraphElement;
	private readonly hud: HTMLParagraphElement;
	private readonly progressBar: HTMLProgressElement;
	private readonly scanButton: HTMLButtonElement;
	private readonly dailyButton: HTMLButtonElement;
	private readonly shareButton: HTMLButtonElement;
	private readonly pauseButton: HTMLButtonElement;
	private readonly helpButton: HTMLButtonElement;
	private readonly muteButton: HTMLButtonElement;
	private readonly completionOverlay: HTMLElement;
	private readonly completionSummary: HTMLParagraphElement;
	private readonly completionTitle: HTMLHeadingElement;
	private readonly completionReplayButton: HTMLButtonElement;
	private readonly pauseDialog: PauseDialogElements;
	private readonly helpDialog: HelpDialogElements;
	private readonly liveAnnouncer: HTMLParagraphElement;
	private readonly levelBrowser: LevelBrowser;
	private readonly shareDialog: HTMLElement;
	private readonly shareCanvas: HTMLCanvasElement;
	private readonly shareUrlInput: HTMLInputElement;
	private readonly statistics: HTMLParagraphElement;
	private readonly achievementNotice: HTMLParagraphElement;
	private readonly achievementItems = new Map<AchievementId, HTMLLIElement>();
	private readonly rankingsList: HTMLOListElement;
	private readonly rankingsDailyOnly: HTMLInputElement;
	private readonly progressFileInput: HTMLInputElement;
	private readonly installNotice: HTMLElement;
	private readonly installButton: HTMLButtonElement;
	private installPrompt: DeferredInstallPrompt | undefined;
	private detector: BarcodeDetectorLike | undefined;
	private worker: Worker | undefined;
	private workerInitializationError: string | undefined;
	private stream: MediaStream | undefined;
	private scanTimer: number | undefined;
	private waitingForWorker = false;
	private currentSeed: string | undefined;
	private currentDailyDate: string | undefined;
	private currentCampaignLevel: DefaultLevel | undefined;
	private currentDifficulty = DEFAULT_DIFFICULTY;
	private paused = false;
	private muted = false;
	private levelCompleted = false;
	private helpPausedGame = false;

	public constructor(
		root: HTMLElement,
		onLevel: (level: GeneratedLevel) => void,
		controlsRoot: HTMLElement = root,
	) {
		this.root = root;
		this.onLevel = onLevel;
		this.controlsRoot = controlsRoot;
		const panel = document.createElement("section");
		panel.className = "scanner-panel";
		panel.setAttribute("aria-label", "QR scanner and level testing");

		const controls = document.createElement("div");
		controls.className = "scanner-controls";
		this.scanButton = document.createElement("button");
		this.scanButton.type = "button";
		this.scanButton.textContent = "Scan Camera";
		this.scanButton.addEventListener("click", () => {
			if (this.stream) {
				this.stopCamera();
			} else {
				void this.startCamera();
			}
		});
		this.dailyButton = document.createElement("button");
		this.dailyButton.type = "button";
		this.dailyButton.className = "daily-challenge-button";
		this.dailyButton.textContent = "Play Today's Seed";
		this.dailyButton.addEventListener("click", () => {
			const date = new Date();
			const dailySeed = createDailyChallengeSeed(date);
			this.input.value = dailySeed;
			void this.submitPayload(
				dailySeed,
				false,
				date.toISOString().slice(0, 10),
			);
		});
		const uploadLabel = document.createElement("label");
		uploadLabel.className = "toolbar-button upload-button";
		uploadLabel.htmlFor = "qr-image-input";
		uploadLabel.textContent = "Upload QR Image";
		this.imageInput = document.createElement("input");
		this.imageInput.id = "qr-image-input";
		this.imageInput.className = "visually-hidden";
		this.imageInput.type = "file";
		this.imageInput.accept = "image/*";
		this.imageInput.addEventListener("change", () => {
			const file = this.imageInput.files?.[0];
			if (file) {
				void this.decodeQrImage(file);
			}
		});
		this.shareButton = document.createElement("button");
		this.shareButton.type = "button";
		this.shareButton.textContent = "Share Level";
		this.shareButton.disabled = true;
		this.shareButton.addEventListener("click", () => {
			void this.shareCurrentLevel();
		});
		controls.append(
			this.scanButton,
			this.dailyButton,
			uploadLabel,
			this.imageInput,
			this.shareButton,
		);

		const inputForm = document.createElement("form");
		inputForm.className = "seed-form";
		const inputLabel = document.createElement("label");
		inputLabel.htmlFor = "qr-seed-input";
		inputLabel.textContent = "Custom Seed Input";
		this.input = document.createElement("input");
		this.input.id = "qr-seed-input";
		this.input.type = "text";
		this.input.autocomplete = "off";
		this.input.maxLength = 8_859;
		this.input.placeholder = "Enter any text to generate a level";
		this.input.required = true;
		const submit = document.createElement("button");
		submit.type = "submit";
		submit.textContent = "Play Seed";
		this.difficultySelect = document.createElement("select");
		this.difficultySelect.id = "difficulty-select";
		this.difficultySelect.setAttribute("aria-label", "Difficulty");
		for (const difficulty of DIFFICULTIES) {
			const option = document.createElement("option");
			option.value = difficulty.value;
			option.textContent = difficulty.label;
			this.difficultySelect.append(option);
		}
		this.difficultySelect.value = DEFAULT_DIFFICULTY;
		const difficultyLabel = document.createElement("label");
		difficultyLabel.className = "difficulty-control";
		difficultyLabel.htmlFor = this.difficultySelect.id;
		difficultyLabel.append("Difficulty", this.difficultySelect);
		this.difficultySelect.addEventListener("change", () => {
			const selectedDifficulty = this.difficultySelect.value;
			if (!isDifficulty(selectedDifficulty)) {
				this.difficultySelect.value = this.currentDifficulty;
				this.setFeedback("Choose one of the listed difficulty levels.");
				return;
			}
			this.currentDifficulty = selectedDifficulty;
			if (this.currentSeed !== undefined) {
				this.setFeedback(`Generating ${selectedDifficulty} level…`);
				void this.submitPayload(this.currentSeed);
			}
		});
		this.livesModeToggle = document.createElement("input");
		this.livesModeToggle.type = "checkbox";
		this.livesModeToggle.id = "lives-mode-toggle";
		this.livesModeToggle.addEventListener("change", () => {
			if (this.currentCampaignLevel) {
				void this.playCampaignLevel(this.currentCampaignLevel);
			} else if (this.currentSeed !== undefined) {
				void this.submitPayload(this.currentSeed);
			}
		});
		const livesLabel = document.createElement("label");
		livesLabel.className = "lives-mode-control";
		livesLabel.htmlFor = this.livesModeToggle.id;
		livesLabel.append(this.livesModeToggle, " Lives mode (3 lives)");
		inputForm.append(
			inputLabel,
			this.input,
			submit,
			difficultyLabel,
			livesLabel,
		);
		inputForm.addEventListener("submit", (event) => {
			event.preventDefault();
			void this.submitPayload(this.input.value);
		});
		controls.append(inputForm);

		const presetList = document.createElement("div");
		presetList.className = "preset-list";
		for (const preset of presets) {
			const button = document.createElement("button");
			button.type = "button";
			button.textContent = preset;
			button.addEventListener("click", () => {
				this.input.value = preset;
				void this.submitPayload(preset);
			});
			presetList.append(button);
		}
		controls.append(presetList);

		this.video = document.createElement("video");
		this.video.className = "camera-preview";
		this.video.playsInline = true;
		this.video.muted = true;
		this.video.autoplay = true;
		this.video.setAttribute("playsinline", "");
		this.video.setAttribute("muted", "");
		this.video.setAttribute("autoplay", "");
		this.video.hidden = true;

		this.canvas = document.createElement("canvas");
		const context = this.canvas.getContext("2d", { willReadFrequently: true });
		if (context === null) {
			throw new Error("Unable to initialize the QR scanner canvas");
		}
		this.context = context;

		this.feedback = document.createElement("p");
		this.feedback.className = "scanner-feedback";
		this.feedback.setAttribute("role", "status");
		this.feedback.setAttribute("aria-live", "polite");
		this.liveAnnouncer = document.createElement("p");
		this.liveAnnouncer.className = "visually-hidden";
		this.liveAnnouncer.setAttribute("role", "status");
		this.liveAnnouncer.setAttribute("aria-live", "polite");
		this.connectionStatus = document.createElement("p");
		this.connectionStatus.className = "connection-status";
		this.connectionStatus.setAttribute("role", "status");
		this.connectionStatus.setAttribute("aria-live", "polite");
		this.updateConnectionStatus();
		this.levelBrowser = new LevelBrowser(
			(level) => void this.playCampaignLevel(level),
			(message) => this.setFeedback(message),
		);
		const progressPanel = document.createElement("details");
		progressPanel.className = "progress-dashboard";
		const progressHeading = document.createElement("summary");
		progressHeading.textContent = "Stats & Achievements";
		this.statistics = document.createElement("p");
		this.statistics.className = "progress-statistics";
		this.achievementNotice = document.createElement("p");
		this.achievementNotice.className = "achievement-notice";
		this.achievementNotice.setAttribute("role", "status");
		this.achievementNotice.setAttribute("aria-live", "polite");
		const achievementList = document.createElement("ul");
		achievementList.className = "achievement-list";
		for (const achievement of ACHIEVEMENTS) {
			const item = document.createElement("li");
			item.textContent = `${achievement.name} — ${achievement.description}`;
			item.dataset.achievementId = achievement.id;
			item.setAttribute("aria-label", `${achievement.name}: locked`);
			this.achievementItems.set(achievement.id, item);
			achievementList.append(item);
		}
		const progressActions = document.createElement("div");
		progressActions.className = "progress-actions";
		const exportButton = document.createElement("button");
		exportButton.type = "button";
		exportButton.textContent = "Export Progress";
		exportButton.addEventListener("click", () => this.exportProgress());
		const importLabel = document.createElement("label");
		importLabel.className = "toolbar-button";
		importLabel.htmlFor = "progress-import-input";
		importLabel.textContent = "Import Progress";
		this.progressFileInput = document.createElement("input");
		this.progressFileInput.id = "progress-import-input";
		this.progressFileInput.type = "file";
		this.progressFileInput.accept = "application/json,.json";
		this.progressFileInput.className = "visually-hidden";
		this.progressFileInput.addEventListener("change", () => {
			const file = this.progressFileInput.files?.[0];
			if (file) void this.importProgressFile(file);
		});
		progressActions.append(exportButton, importLabel, this.progressFileInput);
		const rankingsHeading = document.createElement("h3");
		rankingsHeading.className = "rankings-heading";
		rankingsHeading.textContent = "Local Rankings";
		this.rankingsDailyOnly = document.createElement("input");
		this.rankingsDailyOnly.type = "checkbox";
		this.rankingsDailyOnly.id = "rankings-daily-only";
		this.rankingsDailyOnly.addEventListener("change", () =>
			this.refreshRankings(),
		);
		const rankingsFilterLabel = document.createElement("label");
		rankingsFilterLabel.className = "rankings-filter";
		rankingsFilterLabel.htmlFor = this.rankingsDailyOnly.id;
		rankingsFilterLabel.append(
			this.rankingsDailyOnly,
			" Today's Daily Challenge only",
		);
		this.rankingsList = document.createElement("ol");
		this.rankingsList.className = "rankings-list";
		this.rankingsList.setAttribute("aria-label", "Local top scores");
		progressPanel.append(
			progressHeading,
			this.statistics,
			this.achievementNotice,
			achievementList,
			rankingsHeading,
			rankingsFilterLabel,
			this.rankingsList,
			progressActions,
		);
		this.refreshProgress();
		this.refreshRankings();
		this.installNotice = document.createElement("section");
		this.installNotice.className = "install-notice";
		this.installNotice.hidden = true;
		this.installNotice.setAttribute("aria-labelledby", "install-title");
		const installTitle = document.createElement("h2");
		installTitle.id = "install-title";
		installTitle.textContent = "Take QR to Level offline";
		const installDescription = document.createElement("p");
		installDescription.textContent =
			"Install the game for quick access and cached offline play.";
		this.installButton = document.createElement("button");
		this.installButton.type = "button";
		this.installButton.textContent = "Install Game";
		this.installButton.addEventListener("click", () => {
			void this.promptInstall();
		});
		const dismissInstall = document.createElement("button");
		dismissInstall.type = "button";
		dismissInstall.textContent = "Not now";
		dismissInstall.addEventListener("click", () => this.dismissInstallNotice());
		const installActions = document.createElement("div");
		installActions.className = "progress-actions";
		installActions.append(this.installButton, dismissInstall);
		this.installNotice.append(installTitle, installDescription, installActions);

		this.hud = document.createElement("p");
		this.hud.className = "game-hud";
		this.hud.setAttribute("aria-live", "polite");
		this.hud.textContent = "Loading today's Daily Challenge…";
		this.progressBar = document.createElement("progress");
		this.progressBar.className = "coin-progress";
		this.progressBar.max = 1;
		this.progressBar.value = 0;
		this.progressBar.setAttribute("aria-label", "Coins collected");

		this.pauseButton = document.createElement("button");
		this.pauseButton.type = "button";
		this.pauseButton.className = "hud-action-button";
		this.pauseButton.textContent = "Pause";
		this.pauseButton.setAttribute("aria-pressed", "false");
		this.pauseButton.addEventListener("click", () => {
			this.togglePause();
		});

		this.helpButton = document.createElement("button");
		this.helpButton.type = "button";
		this.helpButton.className = "hud-action-button";
		this.helpButton.textContent = "Help";
		this.helpButton.addEventListener("click", () => {
			this.openHelp();
		});

		this.muteButton = document.createElement("button");
		this.muteButton.type = "button";
		this.muteButton.className = "mute-button";
		this.muteButton.textContent = "Mute Audio";
		this.muteButton.setAttribute("aria-pressed", "false");
		this.muteButton.addEventListener("click", () => {
			this.toggleMute();
		});

		const hudActions = document.createElement("div");
		hudActions.className = "hud-actions";
		hudActions.append(this.pauseButton, this.helpButton, this.muteButton);

		const hudRow = document.createElement("div");
		hudRow.className = "hud-row";
		const hudContent = document.createElement("div");
		hudContent.className = "hud-content";
		hudContent.append(this.hud, this.progressBar);
		hudRow.append(hudContent, hudActions);
		panel.append(
			controls,
			inputForm,
			presetList,
			this.levelBrowser.element,
			progressPanel,
			this.installNotice,
			this.video,
			this.connectionStatus,
			this.feedback,
			this.liveAnnouncer,
			hudRow,
		);
		this.root.append(panel);
		const completion = createCompletionDialog(
			() => void this.shareCurrentLevel(),
			() => this.replayCurrentLevel(),
			() => this.scanButton.click(),
		);
		this.completionOverlay = completion.overlay;
		this.completionTitle = completion.title;
		this.completionSummary = completion.summary;
		this.completionReplayButton = completion.replayButton;
		this.pauseDialog = createPauseDialog({
			onResume: () => this.togglePause(false),
			onRestart: () => {
				this.pauseDialog.overlay.hidden = true;
				this.replayCurrentLevel();
			},
			onOpenHelp: () => {
				this.pauseDialog.overlay.hidden = true;
				this.openHelp(false);
			},
			onToggleMute: () => this.toggleMute(),
		});
		this.helpDialog = createHelpDialog(() => this.closeHelp());
		const share = this.createShareDialog();
		this.shareDialog = share.dialog;
		this.shareCanvas = share.canvas;
		this.shareUrlInput = share.urlInput;
		this.setupWorker();
		window.addEventListener("qr-game-hud", this.handleHudUpdate);
		window.addEventListener("qr-audio-state", this.handleAudioState);
		window.addEventListener("qr-pause-state", this.handlePauseState);
		window.addEventListener("qr-scene-ready", this.handleSceneReady);
		window.addEventListener("qr-audio-error", this.handleAudioError);
		window.addEventListener("qr-game-error", this.handleGameError);
		window.addEventListener("qr-game-announce", this.handleGameAnnounce);
		window.addEventListener("qr-progress-updated", this.handleProgressUpdate);
		window.addEventListener("keydown", this.handleGlobalKeyDown);
		window.addEventListener("online", this.updateConnectionStatus);
		window.addEventListener("offline", this.updateConnectionStatus);
		window.addEventListener(
			"beforeinstallprompt",
			this.handleBeforeInstallPrompt,
		);
		window.addEventListener("appinstalled", this.handleAppInstalled);
		addDpadControls(this.controlsRoot, () => this.scanButton.click());
		this.maybeShowOnboarding();
	}

	public openLevel(resolved: ResolvedInitialLevel): void {
		this.currentSeed = resolved.seed.text;
		this.currentDailyDate = resolved.level.dailyChallengeDate;
		this.currentCampaignLevel = undefined;
		this.currentDifficulty = resolved.level.difficulty;
		this.livesModeToggle.checked = resolved.level.livesMode === true;
		this.difficultySelect.value = this.currentDifficulty;
		this.input.value = resolved.seed.text;
		this.shareButton.disabled = false;
		this.completionOverlay.hidden = true;
		this.pauseDialog.overlay.hidden = true;
		this.levelCompleted = false;
		this.onLevel(resolved.level);
		this.setFeedback(
			resolved.fallbackMessage ??
				`Ready to play ${resolved.level.palette.name}.`,
		);
	}

	public reportError(error: unknown): void {
		this.setFeedback(
			error instanceof Error ? error.message : "Unable to load a level.",
		);
	}

	public destroy(): void {
		this.stopCamera();
		this.worker?.terminate();
		this.worker = undefined;
		window.removeEventListener("qr-game-hud", this.handleHudUpdate);
		window.removeEventListener("qr-audio-state", this.handleAudioState);
		window.removeEventListener("qr-pause-state", this.handlePauseState);
		window.removeEventListener("qr-scene-ready", this.handleSceneReady);
		window.removeEventListener("qr-audio-error", this.handleAudioError);
		window.removeEventListener("qr-game-error", this.handleGameError);
		window.removeEventListener("qr-game-announce", this.handleGameAnnounce);
		window.removeEventListener(
			"qr-progress-updated",
			this.handleProgressUpdate,
		);
		window.removeEventListener("keydown", this.handleGlobalKeyDown);
		window.removeEventListener("online", this.updateConnectionStatus);
		window.removeEventListener("offline", this.updateConnectionStatus);
		window.removeEventListener(
			"beforeinstallprompt",
			this.handleBeforeInstallPrompt,
		);
		window.removeEventListener("appinstalled", this.handleAppInstalled);
		this.completionOverlay.remove();
		this.pauseDialog.overlay.remove();
		this.helpDialog.overlay.remove();
		this.shareDialog.remove();
		this.levelBrowser.element.remove();
	}

	private readonly handleHudUpdate = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const update = event.detail as HudUpdate;
		const minutes = Math.floor(update.elapsedSeconds / 60);
		const seconds = Math.floor(update.elapsedSeconds % 60)
			.toString()
			.padStart(2, "0");
		const best =
			update.bestTimeSeconds === undefined
				? ""
				: ` · Best ${this.formatTime(update.bestTimeSeconds)}`;
		const complete = update.completed
			? update.failed
				? " · Out of lives"
				: update.perfectClear
					? " · Perfect clear! ★"
					: " · Level clear!"
			: "";
		const lives =
			update.livesRemaining === undefined
				? ""
				: ` · Lives ${update.livesRemaining}/${DEFAULT_LIVES}`;
		this.hud.textContent = `Seed ${update.hashHex.slice(0, 8)} · Coins ${update.coinsCollected}/${update.coinTotal} · Time ${minutes}:${seconds} · Moves ${update.moves}${lives}${best}${complete}`;
		this.progressBar.max = Math.max(update.coinTotal, 1);
		this.progressBar.value = update.coinsCollected;
		this.progressBar.setAttribute(
			"aria-valuetext",
			`${update.coinsCollected} of ${update.coinTotal} coins`,
		);
		this.completionTitle.textContent = update.failed
			? "Out of Lives"
			: "Level Clear";
		this.completionReplayButton.textContent = update.failed
			? "Try Again"
			: "Replay";
		const scoreText =
			update.score !== undefined && update.rank !== undefined && !update.failed
				? ` · Score ${update.score} (${update.rank})`
				: "";
		this.completionSummary.textContent = `Time ${minutes}:${seconds} · Coins ${update.coinsCollected}/${update.coinTotal} · Moves ${update.moves}${update.livesRemaining === undefined ? "" : ` · Lives remaining ${update.livesRemaining}/${DEFAULT_LIVES}`}${scoreText}${update.perfectClear ? " · PERFECT CLEAR ★" : ""}${best}`;
		const wasCompleted = this.levelCompleted;
		this.levelCompleted = update.completed;
		this.completionOverlay.hidden = !update.completed;
		if (update.completed) {
			this.pauseDialog.overlay.hidden = true;
		}
		if (
			update.completed &&
			!update.failed &&
			!wasCompleted &&
			update.score !== undefined &&
			update.rank !== undefined
		) {
			try {
				const entryId =
					update.campaignLevelId ?? `seed:${update.hashHex.slice(0, 8)}`;
				const entryLabel = this.currentCampaignLevel
					? `${this.currentCampaignLevel.id.slice(-3)} · ${this.currentCampaignLevel.name}`
					: update.dailyChallengeDate !== undefined
						? `Daily ${update.dailyChallengeDate}`
						: (this.currentSeed ?? `Seed ${update.hashHex.slice(0, 8)}`);
				recordLeaderboardRun(window.localStorage, {
					id: entryId,
					label: entryLabel,
					difficulty: update.difficulty,
					score: update.score,
					rank: update.rank,
					elapsedSeconds: update.elapsedSeconds,
					perfectClear: update.perfectClear,
					livesMode: update.livesRemaining !== undefined,
					recordedAt: new Date().toISOString(),
					...(update.dailyChallengeDate !== undefined
						? { dailyDate: update.dailyChallengeDate }
						: {}),
				});
				this.refreshRankings();
			} catch (error) {
				this.setFeedback(
					error instanceof Error
						? `Score could not be saved: ${error.message}`
						: "Score could not be saved.",
				);
			}
		}
		if (update.completed && !update.failed) {
			try {
				window.localStorage.setItem("qr-install-unlocked", "true");
			} catch {
				// The browser may deny local persistence; this does not block completion.
			}
			this.updateInstallNoticeVisibility();
		}
		if (update.campaignLevelId !== undefined && !update.failed) {
			this.levelBrowser.updateProgress(
				update.campaignLevelId,
				update.bestTimeSeconds,
				update.completed,
				update.perfectClear,
			);
		}
	};

	private readonly handleAudioState = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { muted?: unknown };
		if (typeof detail.muted === "boolean") {
			this.updateMuteButton(detail.muted);
		}
	};

	private readonly handlePauseState = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { paused?: unknown };
		if (typeof detail.paused !== "boolean") {
			return;
		}
		this.paused = detail.paused;
		this.pauseButton.textContent = this.paused ? "Resume" : "Pause";
		this.pauseButton.setAttribute("aria-pressed", this.paused.toString());
		if (this.paused && this.helpDialog.overlay.hidden && !this.levelCompleted) {
			const label = this.currentCampaignLevel
				? `${this.currentCampaignLevel.name} (${this.currentDifficulty})`
				: `${this.currentSeed ?? "Current seed"} (${this.currentDifficulty})`;
			this.pauseDialog.summary.textContent = `${label}${this.livesModeToggle.checked ? " · Lives mode" : ""}`;
			this.pauseDialog.overlay.hidden = false;
			this.pauseDialog.resumeButton.focus();
		} else {
			this.pauseDialog.overlay.hidden = true;
		}
	};

	private readonly handleSceneReady = (): void => {
		if (!this.helpDialog.overlay.hidden) {
			this.togglePause(true);
		}
	};

	private readonly handleGlobalKeyDown = (event: KeyboardEvent): void => {
		if (event.ctrlKey || event.metaKey || event.altKey) {
			return;
		}
		const target = event.target;
		const isTyping =
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			(target instanceof HTMLElement && target.isContentEditable);
		if (event.key === "Escape") {
			if (!this.shareDialog.hidden) {
				this.shareDialog.hidden = true;
				return;
			}
			if (!this.helpDialog.overlay.hidden) {
				this.closeHelp();
				return;
			}
			if (!this.pauseDialog.overlay.hidden) {
				this.togglePause(false);
				return;
			}
			if (!isTyping && !this.levelCompleted) {
				this.togglePause(true);
			}
			return;
		}
		if (isTyping) {
			return;
		}
		const lower = event.key.toLowerCase();
		if (
			lower === "p" &&
			this.helpDialog.overlay.hidden &&
			this.shareDialog.hidden &&
			!this.levelCompleted
		) {
			event.preventDefault();
			this.togglePause();
		} else if (
			lower === "r" &&
			this.helpDialog.overlay.hidden &&
			this.shareDialog.hidden
		) {
			event.preventDefault();
			this.pauseDialog.overlay.hidden = true;
			this.completionOverlay.hidden = true;
			this.replayCurrentLevel();
		} else if (lower === "m") {
			event.preventDefault();
			this.toggleMute();
		} else if (lower === "h" || event.key === "?") {
			event.preventDefault();
			if (this.helpDialog.overlay.hidden) {
				this.openHelp();
			} else {
				this.closeHelp();
			}
		}
	};

	private readonly handleAudioError = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { message?: unknown };
		if (typeof detail.message === "string") {
			this.setFeedback(`Audio unavailable: ${detail.message}`);
		}
	};

	private readonly handleGameError = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { message?: unknown };
		if (typeof detail.message === "string") {
			this.setFeedback(detail.message);
		}
	};

	private readonly handleGameAnnounce = (event: Event): void => {
		if (!(event instanceof CustomEvent)) {
			return;
		}
		const detail = event.detail as { message?: unknown };
		if (typeof detail.message === "string") {
			this.announce(detail.message);
		}
	};

	private announce(message: string): void {
		this.liveAnnouncer.textContent = "";
		window.requestAnimationFrame(() => {
			this.liveAnnouncer.textContent = message;
		});
	}

	private readonly handleProgressUpdate = (event: Event): void => {
		if (!(event instanceof CustomEvent)) return;
		const detail = event.detail as { achievementIds?: unknown };
		const ids = Array.isArray(detail.achievementIds)
			? detail.achievementIds.filter(
					(id): id is AchievementId =>
						typeof id === "string" &&
						ACHIEVEMENTS.some((achievement) => achievement.id === id),
				)
			: [];
		this.refreshProgress(ids);
	};

	private readonly updateConnectionStatus = (): void => {
		const offline = !navigator.onLine;
		this.connectionStatus.textContent = offline
			? "Offline · The cached game and local campaign progress remain available."
			: "Online";
		this.connectionStatus.classList.toggle("is-offline", offline);
	};

	private readonly handleBeforeInstallPrompt = (event: Event): void => {
		event.preventDefault();
		this.installPrompt = event as DeferredInstallPrompt;
		this.updateInstallNoticeVisibility();
	};

	private readonly handleAppInstalled = (): void => {
		this.installNotice.hidden = true;
		this.installPrompt = undefined;
	};

	private updateInstallNoticeVisibility(): void {
		try {
			this.installNotice.hidden =
				this.installPrompt === undefined ||
				window.localStorage.getItem("qr-install-unlocked") !== "true" ||
				window.localStorage.getItem("qr-install-dismissed") === "true";
		} catch {
			this.installNotice.hidden = true;
		}
	}

	private dismissInstallNotice(): void {
		this.installNotice.hidden = true;
		try {
			window.localStorage.setItem("qr-install-dismissed", "true");
		} catch {
			// Dismissing the message is still respected for the current page session.
		}
	}

	private async promptInstall(): Promise<void> {
		const prompt = this.installPrompt;
		if (!prompt) return;
		try {
			await prompt.prompt();
			await prompt.userChoice;
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? `Install prompt unavailable: ${error.message}`
					: "Install prompt unavailable.",
			);
		} finally {
			this.installPrompt = undefined;
			this.installNotice.hidden = true;
		}
	}

	private refreshProgress(newlyEarned: readonly AchievementId[] = []): void {
		try {
			const profile = readProgressProfile(window.localStorage);
			const streaks = getDailyStreaks(profile.dailyCompletionDates);
			const today = new Date().toISOString().slice(0, 10);
			const completedToday = profile.dailyCompletionDates.includes(today);
			this.dailyButton.textContent = completedToday
				? "Today's Seed ✓ Completed"
				: "Play Today's Seed";
			const favoriteBiome = Object.entries(profile.biomeCounts)
				.filter(([, count]) => count > 0)
				.sort((left, right) => right[1] - left[1])[0]?.[0];
			const best =
				profile.bestCompletionTimeSeconds === null
					? "Not set"
					: this.formatTime(profile.bestCompletionTimeSeconds);
			const difficultySummary = DIFFICULTIES.map(
				({ value, label }) => `${label} ${profile.difficultyBreakdown[value]}`,
			).join(" / ");
			this.statistics.textContent =
				`Games ${profile.gamesPlayed} · Clears ${profile.levelsCompleted} · Perfect ${profile.perfectClears} · Coins ${profile.totalCoins} · ` +
				`Playtime ${this.formatTime(profile.totalPlaytimeSeconds)} · Best ${best} · ` +
				`Daily streak ${streaks.current} (longest ${streaks.longest}) · ` +
				`Favorite biome ${favoriteBiome ?? "—"} · Daily challenge ${completedToday ? "completed today" : "not completed today"} · ` +
				`Difficulty: ${difficultySummary}`;
			const unlocked = new Set(profile.unlockedAchievements);
			for (const achievement of ACHIEVEMENTS) {
				const item = this.achievementItems.get(achievement.id);
				if (!item) continue;
				const isUnlocked = unlocked.has(achievement.id);
				item.textContent = `${isUnlocked ? "✓ Unlocked" : "Locked"}: ${achievement.name} — ${achievement.description}`;
				item.setAttribute(
					"aria-label",
					`${achievement.name}: ${isUnlocked ? "unlocked" : "locked"}`,
				);
				item.classList.toggle("achievement-unlocked", isUnlocked);
			}
			if (newlyEarned.length > 0) {
				const names = newlyEarned
					.map(
						(id) =>
							ACHIEVEMENTS.find((achievement) => achievement.id === id)?.name,
					)
					.filter((name): name is string => name !== undefined);
				this.achievementNotice.textContent = `Achievement unlocked: ${names.join(", ")}`;
			}
		} catch (error) {
			this.statistics.textContent = "Progress statistics are unavailable.";
			this.setFeedback(
				error instanceof Error
					? `Progress could not be loaded: ${error.message}`
					: "Progress could not be loaded.",
			);
		}
	}

	private exportProgress(): void {
		try {
			const contents = createProgressExport(window.localStorage);
			const blob = new Blob([contents], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `qr-game-progress-${new Date().toISOString().slice(0, 10)}.json`;
			link.click();
			window.setTimeout(() => URL.revokeObjectURL(url), 0);
			this.setFeedback("Progress exported as a JSON backup.");
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? `Progress could not be exported: ${error.message}`
					: "Progress could not be exported.",
			);
		}
	}

	private async importProgressFile(file: File): Promise<void> {
		if (file.size > MAX_PROGRESS_IMPORT_BYTES) {
			this.setFeedback("Progress file is larger than the 1 MB import limit.");
			this.progressFileInput.value = "";
			return;
		}
		const replace = window.confirm(
			"Replace existing QR Game progress with this file? Choose Cancel to merge it with current progress.",
		);
		try {
			const newlyEarned = importProgress(
				window.localStorage,
				await file.text(),
				replace ? "replace" : "merge",
			);
			this.levelBrowser.reloadProgress();
			this.refreshProgress(newlyEarned);
			this.refreshRankings();
			this.setFeedback(
				replace
					? "Progress replaced from backup."
					: "Progress merged from backup.",
			);
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? error.message
					: "Progress import failed; current progress was kept.",
			);
		} finally {
			this.progressFileInput.value = "";
		}
	}

	private createShareDialog(): {
		dialog: HTMLElement;
		canvas: HTMLCanvasElement;
		urlInput: HTMLInputElement;
	} {
		const dialog = document.createElement("section");
		dialog.className = "share-overlay";
		dialog.hidden = true;
		dialog.setAttribute("role", "dialog");
		dialog.setAttribute("aria-modal", "true");
		dialog.setAttribute("aria-labelledby", "share-title");
		const card = document.createElement("div");
		card.className = "share-card";
		const title = document.createElement("h2");
		title.id = "share-title";
		title.textContent = "Share this level";
		const canvas = document.createElement("canvas");
		canvas.className = "share-qr";
		canvas.setAttribute("aria-label", "QR code for the level link");
		const urlInput = document.createElement("input");
		urlInput.type = "url";
		urlInput.readOnly = true;
		urlInput.setAttribute("aria-label", "Level share link");
		const actions = document.createElement("div");
		actions.className = "completion-actions";
		const copy = document.createElement("button");
		copy.type = "button";
		copy.textContent = "Copy Link";
		copy.addEventListener("click", () => {
			void this.copyShareLink();
		});
		const close = document.createElement("button");
		close.type = "button";
		close.textContent = "Close";
		close.addEventListener("click", () => {
			dialog.hidden = true;
		});
		actions.append(copy, close);
		card.append(title, canvas, urlInput, actions);
		dialog.append(card);
		document.body.append(dialog);
		return { dialog, canvas, urlInput };
	}

	private setupWorker(): void {
		try {
			this.worker = new Worker(new URL("./qrWorker.ts", import.meta.url), {
				type: "module",
			});
			this.worker.addEventListener(
				"message",
				(event: MessageEvent<QrWorkerResponse>) => {
					this.waitingForWorker = false;
					if (event.data.type === "decoded") {
						this.stopCamera();
						void this.submitPayload(event.data.value, true);
					}
				},
			);
			this.worker.addEventListener("error", () => {
				this.setFeedback("QR worker failed. Please reload and try again.");
				this.stopCamera();
			});
		} catch (error) {
			this.worker = undefined;
			this.workerInitializationError =
				error instanceof Error
					? error.message
					: "Unable to initialize the QR worker";
		}
	}

	private async startCamera(): Promise<void> {
		if (!navigator.mediaDevices?.getUserMedia) {
			this.setFeedback("Camera access is not available in this browser.");
			return;
		}
		try {
			this.stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: { facingMode: { ideal: "environment" } },
			});
			this.video.srcObject = this.stream;
			this.video.hidden = false;
			await this.video.play();

			const detectorType = (
				globalThis as typeof globalThis & {
					BarcodeDetector?: BarcodeDetectorConstructor;
				}
			).BarcodeDetector;
			if (detectorType) {
				this.detector = new detectorType({ formats: ["qr_code"] });
			} else if (!this.worker) {
				throw new Error(
					this.workerInitializationError ??
						"QR scanning is not supported in this browser",
				);
			}
			this.scanButton.textContent = "Stop Scanning";
			this.setFeedback("Point the camera at a QR code.");
			this.scheduleScan();
		} catch (error) {
			this.stopCamera();
			this.setFeedback(
				error instanceof Error ? error.message : "Unable to start the camera.",
			);
		}
	}

	private stopCamera(): void {
		if (this.scanTimer !== undefined) {
			window.clearTimeout(this.scanTimer);
			this.scanTimer = undefined;
		}
		for (const track of this.stream?.getTracks() ?? []) {
			track.stop();
		}
		this.stream = undefined;
		this.video.srcObject = null;
		this.video.hidden = true;
		this.scanButton.textContent = "Scan QR Code";
		this.waitingForWorker = false;
	}

	private scheduleScan(): void {
		if (!this.stream) {
			return;
		}
		this.scanTimer = window.setTimeout(() => {
			void this.scanFrame();
		}, 150);
	}

	private async scanFrame(): Promise<void> {
		if (
			!this.stream ||
			this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
		) {
			this.scheduleScan();
			return;
		}
		try {
			if (this.detector) {
				const results = await this.detector.detect(this.video);
				const decoded = results[0]?.rawValue;
				if (decoded !== undefined) {
					this.stopCamera();
					await this.submitPayload(decoded, true);
					return;
				}
			} else if (this.worker && !this.waitingForWorker) {
				this.canvas.width = this.video.videoWidth;
				this.canvas.height = this.video.videoHeight;
				this.context.drawImage(this.video, 0, 0);
				const imageData = this.context.getImageData(
					0,
					0,
					this.canvas.width,
					this.canvas.height,
				);
				this.waitingForWorker = true;
				this.worker.postMessage({ data: imageData });
			}
		} catch (error) {
			this.setFeedback(
				error instanceof Error ? error.message : "QR scanning failed.",
			);
			this.stopCamera();
			return;
		}
		this.scheduleScan();
	}

	private async decodeQrImage(file: File): Promise<void> {
		this.imageInput.value = "";
		if (!file.type.startsWith("image/")) {
			this.setFeedback("Choose a supported image file.");
			return;
		}
		if (file.size > MAX_QR_IMAGE_BYTES) {
			this.setFeedback("Image is too large to scan (15 MB maximum).");
			return;
		}

		let bitmap: ImageBitmap | undefined;
		try {
			bitmap = await createImageBitmap(file);
			const pixels = bitmap.width * bitmap.height;
			if (
				bitmap.width === 0 ||
				bitmap.height === 0 ||
				pixels > MAX_QR_IMAGE_PIXELS
			) {
				throw new RangeError("Image dimensions exceed the QR scan limit.");
			}
			this.canvas.width = bitmap.width;
			this.canvas.height = bitmap.height;
			this.context.drawImage(bitmap, 0, 0);
			const image = this.context.getImageData(
				0,
				0,
				this.canvas.width,
				this.canvas.height,
			);
			const decoded = jsQR(image.data, image.width, image.height);
			if (!decoded) {
				throw new Error("No QR code was found in that image.");
			}
			await this.submitPayload(decoded.data, true);
		} catch (error) {
			this.setFeedback(
				error instanceof Error ? error.message : "Unable to scan this image.",
			);
		} finally {
			bitmap?.close();
		}
	}

	private async shareCurrentLevel(): Promise<void> {
		if (this.currentSeed === undefined) {
			this.setFeedback("Play a level before sharing it.");
			return;
		}
		const shareParameters = new URLSearchParams({
			seed: this.currentSeed,
			difficulty: this.currentDifficulty,
		});
		if (this.livesModeToggle.checked) {
			shareParameters.set("mode", "lives");
		}
		const shareUrl = `${window.location.origin}${window.location.pathname}?${shareParameters.toString()}`;
		this.shareUrlInput.value = shareUrl;
		this.shareDialog.hidden = false;
		try {
			await QRCode.toCanvas(this.shareCanvas, shareUrl, {
				width: 224,
				margin: 2,
				errorCorrectionLevel: "M",
			});
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? `Share QR could not be generated: ${error.message}`
					: "Share QR could not be generated.",
			);
			return;
		}
		await this.copyShareLink();
	}

	private async copyShareLink(): Promise<void> {
		if (this.shareUrlInput.value.length === 0) {
			this.setFeedback("Generate a share link first.");
			return;
		}
		if (!navigator.clipboard) {
			this.shareUrlInput.focus();
			this.shareUrlInput.select();
			this.setFeedback("Clipboard unavailable; select and copy the link.");
			return;
		}
		try {
			await navigator.clipboard.writeText(this.shareUrlInput.value);
			this.setFeedback("Level link copied.");
		} catch (error) {
			this.shareUrlInput.focus();
			this.shareUrlInput.select();
			this.setFeedback(
				error instanceof Error
					? `Copy failed (${error.message}); select and copy the link.`
					: "Copy failed; select and copy the link.",
			);
		}
	}

	private async submitPayload(
		payload: string,
		scannedByQr = false,
		dailyDate?: string,
	): Promise<void> {
		try {
			const sanitized = await sanitizeQr(payload);
			const level = generateLevel(sanitized, this.currentDifficulty);
			level.livesMode = this.livesModeToggle.checked;
			const classifiedDailyDate =
				dailyDate ??
				(sanitized.text === createDailyChallengeSeed()
					? new Date().toISOString().slice(0, 10)
					: sanitized.text === this.currentSeed
						? this.currentDailyDate
						: undefined);
			if (classifiedDailyDate !== undefined) {
				level.dailyChallengeDate = classifiedDailyDate;
			}
			this.currentSeed = sanitized.text;
			this.currentDailyDate = classifiedDailyDate;
			this.currentCampaignLevel = undefined;
			this.onLevel(level);
			this.input.value = sanitized.text;
			this.shareButton.disabled = false;
			this.completionOverlay.hidden = true;
			this.pauseDialog.overlay.hidden = true;
			this.levelCompleted = false;
			this.setFeedback(
				`Generated ${level.difficulty} ${level.palette.name} level from QR seed.`,
			);
			if (scannedByQr) {
				try {
					const achievementIds = recordQrScan(window.localStorage);
					this.refreshProgress(achievementIds);
				} catch (error) {
					this.setFeedback(
						error instanceof Error
							? `QR scan counted for gameplay, but statistics could not be saved: ${error.message}`
							: "QR scan counted for gameplay, but statistics could not be saved.",
					);
				}
			}
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? error.message
					: "Unable to generate this level.",
			);
		}
	}

	private async playCampaignLevel(entry: DefaultLevel): Promise<void> {
		try {
			const sanitized = await sanitizeQr(entry.seed);
			const level = {
				...generateLevel(sanitized, entry.difficulty),
				campaignLevelId: entry.id,
				livesMode: this.livesModeToggle.checked,
			};
			this.currentSeed = sanitized.text;
			this.currentDailyDate = undefined;
			this.currentCampaignLevel = entry;
			this.currentDifficulty = entry.difficulty;
			this.difficultySelect.value = entry.difficulty;
			this.input.value = sanitized.text;
			this.onLevel(level);
			this.shareButton.disabled = false;
			this.completionOverlay.hidden = true;
			this.pauseDialog.overlay.hidden = true;
			this.levelCompleted = false;
			this.setFeedback(
				`Playing ${entry.name} · ${entry.difficulty} campaign level.`,
			);
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? error.message
					: "Unable to generate this campaign level.",
			);
		}
	}

	private replayCurrentLevel(): void {
		if (this.currentCampaignLevel !== undefined) {
			void this.playCampaignLevel(this.currentCampaignLevel);
			return;
		}
		void this.submitPayload(this.currentSeed ?? this.input.value);
	}

	private refreshRankings(): void {
		this.rankingsList.replaceChildren();
		try {
			const today = new Date().toISOString().slice(0, 10);
			const entries = readLeaderboardEntries(window.localStorage).filter(
				(entry) => !this.rankingsDailyOnly.checked || entry.dailyDate === today,
			);
			if (entries.length === 0) {
				const empty = document.createElement("li");
				empty.className = "rankings-empty";
				empty.textContent = this.rankingsDailyOnly.checked
					? "No local runs recorded for today's Daily Challenge yet."
					: "Complete a level to record your first local ranking.";
				this.rankingsList.append(empty);
				return;
			}
			for (const entry of entries.slice(0, 10)) {
				const item = document.createElement("li");
				const badges = [
					entry.difficulty,
					entry.perfectClear ? "★ Perfect" : "",
					entry.livesMode ? "Lives" : "",
				]
					.filter(Boolean)
					.join(" · ");
				item.textContent = `${entry.score} pts (${entry.rank}) · ${entry.label} · ${this.formatTime(entry.elapsedSeconds)} · ${badges}`;
				this.rankingsList.append(item);
			}
		} catch {
			const errorItem = document.createElement("li");
			errorItem.className = "rankings-empty";
			errorItem.textContent = "Local rankings are unavailable.";
			this.rankingsList.append(errorItem);
		}
	}

	private setFeedback(message: string): void {
		this.feedback.textContent = message;
	}

	private updateMuteButton(muted: boolean): void {
		this.muted = muted;
		const label = muted ? "Unmute Audio" : "Mute Audio";
		this.muteButton.textContent = label;
		this.muteButton.setAttribute("aria-pressed", muted.toString());
		this.pauseDialog.muteButton.textContent = label;
	}

	private toggleMute(): void {
		const muted = !this.muted;
		this.updateMuteButton(muted);
		window.dispatchEvent(
			new CustomEvent("qr-audio-mute", { detail: { muted } }),
		);
	}

	private togglePause(force?: boolean): void {
		if (this.levelCompleted) {
			return;
		}
		const paused = force ?? !this.paused;
		window.dispatchEvent(
			new CustomEvent("qr-pause-toggle", { detail: { paused } }),
		);
	}

	private openHelp(pauseGame = !this.paused): void {
		this.helpPausedGame = pauseGame && !this.paused && !this.levelCompleted;
		if (this.helpPausedGame) {
			this.togglePause(true);
		}
		this.helpDialog.overlay.hidden = false;
		this.helpDialog.closeButton.focus();
	}

	private closeHelp(): void {
		this.helpDialog.overlay.hidden = true;
		try {
			window.localStorage.setItem("qr-onboarding-seen", "true");
		} catch {
			// Local storage may be unavailable; onboarding remains dismissed for this session.
		}
		if (this.helpPausedGame) {
			this.helpPausedGame = false;
			this.togglePause(false);
		} else if (this.paused && !this.levelCompleted) {
			this.pauseDialog.overlay.hidden = false;
			this.pauseDialog.resumeButton.focus();
		}
	}

	private maybeShowOnboarding(): void {
		const app = document.querySelector("#app");
		if (app?.classList.contains("embed-mode")) {
			return;
		}
		try {
			if (window.localStorage.getItem("qr-onboarding-seen") === "true") {
				return;
			}
		} catch {
			return;
		}
		this.openHelp(true);
	}

	private formatTime(seconds: number): string {
		const minutes = Math.floor(seconds / 60);
		const remainingSeconds = Math.floor(seconds % 60)
			.toString()
			.padStart(2, "0");
		return `${minutes}:${remainingSeconds}`;
	}
}
