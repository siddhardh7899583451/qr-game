import Phaser from "phaser";
import "./style.css";
import { resolveInitialLevel } from "./game/initialLevel";
import { MainScene } from "./game/MainScene";
import type { GeneratedLevel } from "./generator/levelGenerator";
import { ScannerOverlay } from "./scanner/ScannerOverlay";

const app = document.querySelector<HTMLDivElement>("#app");
if (app === null) {
	throw new Error("Missing #app root");
}

if (new URLSearchParams(window.location.search).get("embed") === "1") {
	app.classList.add("embed-mode");
}

const heading = document.createElement("header");
heading.className = "app-header";
const title = document.createElement("h1");
title.textContent = "QR to Level";
const subtitle = document.createElement("p");
subtitle.textContent =
	"Turn any QR code or text seed into a playable maze. Find the flag, collect coins, and avoid hazards.";
heading.append(title, subtitle);

const scannerRoot = document.createElement("div");
scannerRoot.className = "scanner-root";
const gameRoot = document.createElement("div");
gameRoot.id = "game";
gameRoot.className = "game-root";
const gameControls = document.createElement("div");
gameControls.className = "game-controls";
app.append(heading, scannerRoot, gameRoot, gameControls);

let mainSceneReady = false;
let pendingLevel: GeneratedLevel | undefined;
const dispatchLevel = (level: GeneratedLevel): void => {
	window.dispatchEvent(new CustomEvent("qr-level", { detail: level }));
};
const handleSceneReady = (): void => {
	mainSceneReady = true;
	if (pendingLevel) {
		const level = pendingLevel;
		pendingLevel = undefined;
		dispatchLevel(level);
	}
};
window.addEventListener("qr-scene-ready", handleSceneReady);

const game = new Phaser.Game({
	type: Phaser.AUTO,
	width: 960,
	height: 640,
	parent: gameRoot,
	backgroundColor: "#18181b",
	scene: [MainScene],
	scale: {
		mode: Phaser.Scale.FIT,
		autoCenter: Phaser.Scale.CENTER_BOTH,
	},
	physics: {
		default: "arcade",
		arcade: {
			debug: false,
		},
	},
});

const scanner = new ScannerOverlay(
	scannerRoot,
	(level) => {
		if (mainSceneReady) {
			dispatchLevel(level);
		} else {
			pendingLevel = level;
		}
	},
	gameControls,
);

void resolveInitialLevel(window.location.search)
	.then((resolved) => scanner.openLevel(resolved))
	.catch((error: unknown) => scanner.reportError(error));

window.addEventListener("pagehide", () => {
	scanner.destroy();
	game.destroy(true);
	window.removeEventListener("qr-scene-ready", handleSceneReady);
});
