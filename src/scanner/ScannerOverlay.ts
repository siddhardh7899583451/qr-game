import jsQR from "jsqr";
import * as QRCode from "qrcode";
import { createDailyChallengeSeed } from "../game/gameState";
import type { ResolvedInitialLevel } from "../game/initialLevel";
import type { GeneratedLevel } from "../generator/levelGenerator";
import {
	DEFAULT_DIFFICULTY,
	DIFFICULTIES,
	generateLevel,
	isDifficulty,
} from "../generator/levelGenerator";
import { sanitizeQr } from "../security/sanitizeQr";
import type { QrWorkerResponse } from "./qrWorker";

type BarcodeDetectorLike = {
	detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};

type BarcodeDetectorConstructor = new (options?: {
	formats: string[];
}) => BarcodeDetectorLike;

type HudUpdate = {
	hashHex: string;
	elapsedSeconds: number;
	coinsCollected: number;
	coinTotal: number;
	moves: number;
	bestTimeSeconds: number | undefined;
	completed: boolean;
};

const presets = ["MOSS-TRAIL-01", "EMBER-VAULT-02", "TIDAL-ORBIT-03"];
const MAX_QR_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_QR_IMAGE_PIXELS = 16_777_216;
const directionButtons = [
	{ label: "Up", direction: "up" },
	{ label: "Left", direction: "left" },
	{ label: "Down", direction: "down" },
	{ label: "Right", direction: "right" },
] as const;

export class ScannerOverlay {
	private readonly root: HTMLElement;
	private readonly onLevel: (level: GeneratedLevel) => void;
	private readonly controlsRoot: HTMLElement;
	private readonly video: HTMLVideoElement;
	private readonly canvas: HTMLCanvasElement;
	private readonly context: CanvasRenderingContext2D;
	private readonly input: HTMLInputElement;
	private readonly difficultySelect: HTMLSelectElement;
	private readonly imageInput: HTMLInputElement;
	private readonly feedback: HTMLParagraphElement;
	private readonly hud: HTMLParagraphElement;
	private readonly progressBar: HTMLProgressElement;
	private readonly scanButton: HTMLButtonElement;
	private readonly shareButton: HTMLButtonElement;
	private readonly muteButton: HTMLButtonElement;
	private readonly completionOverlay: HTMLElement;
	private readonly completionSummary: HTMLParagraphElement;
	private readonly shareDialog: HTMLElement;
	private readonly shareCanvas: HTMLCanvasElement;
	private readonly shareUrlInput: HTMLInputElement;
	private detector: BarcodeDetectorLike | undefined;
	private worker: Worker | undefined;
	private workerInitializationError: string | undefined;
	private stream: MediaStream | undefined;
	private scanTimer: number | undefined;
	private waitingForWorker = false;
	private currentSeed: string | undefined;
	private currentDifficulty = DEFAULT_DIFFICULTY;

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
		const dailyButton = document.createElement("button");
		dailyButton.type = "button";
		dailyButton.className = "daily-challenge-button";
		dailyButton.textContent = "Play Daily";
		dailyButton.addEventListener("click", () => {
			const dailySeed = createDailyChallengeSeed();
			this.input.value = dailySeed;
			void this.submitPayload(dailySeed);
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
			dailyButton,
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
		inputForm.append(inputLabel, this.input, submit, difficultyLabel);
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

		this.hud = document.createElement("p");
		this.hud.className = "game-hud";
		this.hud.setAttribute("aria-live", "polite");
		this.hud.textContent = "Loading today's Daily Challenge…";
		this.progressBar = document.createElement("progress");
		this.progressBar.className = "coin-progress";
		this.progressBar.max = 1;
		this.progressBar.value = 0;
		this.progressBar.setAttribute("aria-label", "Coins collected");

		this.muteButton = document.createElement("button");
		this.muteButton.type = "button";
		this.muteButton.className = "mute-button";
		this.muteButton.textContent = "Mute Audio";
		this.muteButton.setAttribute("aria-pressed", "false");
		this.muteButton.addEventListener("click", () => {
			const muted = this.muteButton.getAttribute("aria-pressed") !== "true";
			this.updateMuteButton(muted);
			window.dispatchEvent(
				new CustomEvent("qr-audio-mute", { detail: { muted } }),
			);
		});

		const hudRow = document.createElement("div");
		hudRow.className = "hud-row";
		const hudContent = document.createElement("div");
		hudContent.className = "hud-content";
		hudContent.append(this.hud, this.progressBar);
		hudRow.append(hudContent, this.muteButton);
		panel.append(
			controls,
			inputForm,
			presetList,
			this.video,
			this.feedback,
			hudRow,
		);
		this.root.append(panel);
		const completion = this.createCompletionOverlay();
		this.completionOverlay = completion.overlay;
		this.completionSummary = completion.summary;
		const share = this.createShareDialog();
		this.shareDialog = share.dialog;
		this.shareCanvas = share.canvas;
		this.shareUrlInput = share.urlInput;
		this.setupWorker();
		window.addEventListener("qr-game-hud", this.handleHudUpdate);
		window.addEventListener("qr-audio-state", this.handleAudioState);
		window.addEventListener("qr-audio-error", this.handleAudioError);
		window.addEventListener("qr-game-error", this.handleGameError);
		this.createDpad();
	}

	public openLevel(resolved: ResolvedInitialLevel): void {
		this.currentSeed = resolved.seed.text;
		this.currentDifficulty = resolved.level.difficulty;
		this.difficultySelect.value = this.currentDifficulty;
		this.input.value = resolved.seed.text;
		this.shareButton.disabled = false;
		this.completionOverlay.hidden = true;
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
		window.removeEventListener("qr-audio-error", this.handleAudioError);
		window.removeEventListener("qr-game-error", this.handleGameError);
		this.completionOverlay.remove();
		this.shareDialog.remove();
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
		const complete = update.completed ? " · Level clear!" : "";
		this.hud.textContent = `Seed ${update.hashHex.slice(0, 8)} · Coins ${update.coinsCollected}/${update.coinTotal} · Time ${minutes}:${seconds} · Moves ${update.moves}${best}${complete}`;
		this.progressBar.max = Math.max(update.coinTotal, 1);
		this.progressBar.value = update.coinsCollected;
		this.progressBar.setAttribute(
			"aria-valuetext",
			`${update.coinsCollected} of ${update.coinTotal} coins`,
		);
		this.completionSummary.textContent = `Time ${minutes}:${seconds} · Coins ${update.coinsCollected}/${update.coinTotal} · Moves ${update.moves}${best}`;
		this.completionOverlay.hidden = !update.completed;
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

	private createCompletionOverlay(): {
		overlay: HTMLElement;
		summary: HTMLParagraphElement;
	} {
		const overlay = document.createElement("section");
		overlay.className = "completion-overlay";
		overlay.hidden = true;
		overlay.setAttribute("role", "dialog");
		overlay.setAttribute("aria-modal", "true");
		overlay.setAttribute("aria-labelledby", "completion-title");

		const card = document.createElement("div");
		card.className = "completion-card";
		const title = document.createElement("h2");
		title.id = "completion-title";
		title.textContent = "Level Clear";
		const summary = document.createElement("p");
		summary.className = "completion-summary";
		const actions = document.createElement("div");
		actions.className = "completion-actions";
		const share = document.createElement("button");
		share.type = "button";
		share.textContent = "Share Level Link / QR";
		share.addEventListener("click", () => {
			void this.shareCurrentLevel();
		});
		const replay = document.createElement("button");
		replay.type = "button";
		replay.textContent = "Replay";
		replay.addEventListener("click", () => {
			void this.submitPayload(this.currentSeed ?? this.input.value);
		});
		const nextQr = document.createElement("button");
		nextQr.type = "button";
		nextQr.textContent = "Scan Next QR";
		nextQr.addEventListener("click", () => {
			overlay.hidden = true;
			this.scanButton.click();
		});
		actions.append(share, replay, nextQr);
		card.append(title, summary, actions);
		overlay.append(card);
		document.body.append(overlay);
		return { overlay, summary };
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
						void this.submitPayload(event.data.value);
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
					await this.submitPayload(decoded);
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
			await this.submitPayload(decoded.data);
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

	private async submitPayload(payload: string): Promise<void> {
		try {
			const sanitized = await sanitizeQr(payload);
			const level = generateLevel(sanitized, this.currentDifficulty);
			this.currentSeed = sanitized.text;
			this.onLevel(level);
			this.input.value = sanitized.text;
			this.shareButton.disabled = false;
			this.completionOverlay.hidden = true;
			this.setFeedback(
				`Generated ${level.difficulty} ${level.palette.name} level from QR seed.`,
			);
		} catch (error) {
			this.setFeedback(
				error instanceof Error
					? error.message
					: "Unable to generate this level.",
			);
		}
	}

	private setFeedback(message: string): void {
		this.feedback.textContent = message;
	}

	private updateMuteButton(muted: boolean): void {
		this.muteButton.textContent = muted ? "Unmute Audio" : "Mute Audio";
		this.muteButton.setAttribute("aria-pressed", muted.toString());
	}

	private formatTime(seconds: number): string {
		const minutes = Math.floor(seconds / 60);
		const remainingSeconds = Math.floor(seconds % 60)
			.toString()
			.padStart(2, "0");
		return `${minutes}:${remainingSeconds}`;
	}

	private createDpad(): void {
		const dpad = document.createElement("div");
		dpad.className = "dpad";
		dpad.setAttribute("aria-label", "Touch movement controls");
		for (const { label, direction } of directionButtons) {
			const button = document.createElement("button");
			button.type = "button";
			button.textContent = label;
			button.setAttribute("aria-label", `Move ${label.toLowerCase()}`);
			button.addEventListener("pointerdown", (event) => {
				event.preventDefault();
				button.setPointerCapture(event.pointerId);
				this.dispatchControl(direction, true);
			});
			const stop = (): void => this.dispatchControl(direction, false);
			button.addEventListener("pointerup", stop);
			button.addEventListener("pointercancel", stop);
			button.addEventListener("lostpointercapture", stop);
			dpad.append(button);
		}

		const scanNew = document.createElement("button");
		scanNew.type = "button";
		scanNew.className = "scan-new-button";
		scanNew.textContent = "Scan New QR";
		scanNew.addEventListener("click", () => this.scanButton.click());
		this.controlsRoot.append(dpad, scanNew);
	}

	private dispatchControl(direction: string, pressed: boolean): void {
		window.dispatchEvent(
			new CustomEvent("qr-control", { detail: { direction, pressed } }),
		);
	}
}
