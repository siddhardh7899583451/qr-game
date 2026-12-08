export type PauseDialogElements = {
	overlay: HTMLElement;
	summary: HTMLParagraphElement;
	resumeButton: HTMLButtonElement;
	muteButton: HTMLButtonElement;
};

export type HelpDialogElements = {
	overlay: HTMLElement;
	closeButton: HTMLButtonElement;
};

export function createPauseDialog(handlers: {
	onResume: () => void;
	onRestart: () => void;
	onOpenHelp: () => void;
	onToggleMute: () => void;
}): PauseDialogElements {
	const overlay = document.createElement("section");
	overlay.className = "completion-overlay pause-overlay";
	overlay.hidden = true;
	overlay.setAttribute("role", "dialog");
	overlay.setAttribute("aria-modal", "true");
	overlay.setAttribute("aria-labelledby", "pause-title");

	const card = document.createElement("div");
	card.className = "completion-card pause-card";

	const title = document.createElement("h2");
	title.id = "pause-title";
	title.textContent = "Game Paused";

	const summary = document.createElement("p");
	summary.className = "completion-summary";

	const actions = document.createElement("div");
	actions.className = "completion-actions";

	const resumeButton = document.createElement("button");
	resumeButton.type = "button";
	resumeButton.textContent = "Resume";
	resumeButton.addEventListener("click", handlers.onResume);

	const restartButton = document.createElement("button");
	restartButton.type = "button";
	restartButton.textContent = "Restart Level";
	restartButton.addEventListener("click", handlers.onRestart);

	const helpButton = document.createElement("button");
	helpButton.type = "button";
	helpButton.textContent = "How to Play";
	helpButton.addEventListener("click", handlers.onOpenHelp);

	const muteButton = document.createElement("button");
	muteButton.type = "button";
	muteButton.textContent = "Mute Audio";
	muteButton.addEventListener("click", handlers.onToggleMute);

	actions.append(resumeButton, restartButton, helpButton, muteButton);
	card.append(title, summary, actions);
	overlay.append(card);
	document.body.append(overlay);
	return { overlay, summary, resumeButton, muteButton };
}

export function createHelpDialog(onClose: () => void): HelpDialogElements {
	const overlay = document.createElement("section");
	overlay.className = "completion-overlay help-overlay";
	overlay.hidden = true;
	overlay.setAttribute("role", "dialog");
	overlay.setAttribute("aria-modal", "true");
	overlay.setAttribute("aria-labelledby", "help-title");

	const card = document.createElement("div");
	card.className = "completion-card help-card";

	const title = document.createElement("h2");
	title.id = "help-title";
	title.textContent = "How to Play";

	const list = document.createElement("ul");
	list.className = "help-list";

	const items = [
		"Objective: Collect coins and reach the glowing flag. Collect every coin for a Perfect Clear ★.",
		"Hazards & Lives: Avoid patrolling bombs. Default mode respawns you at the start; turn on Lives mode for a 3-life run.",
		"Seeds & Campaign: Scan a QR code, upload an image, type any seed, play today's Daily Challenge, or browse 100 campaign levels.",
		"Controls: Move with WASD, Arrow keys, or the touch D-pad. Shortcuts: P or Esc pauses, R restarts, M mutes, and H or ? opens Help.",
	];
	for (const text of items) {
		const item = document.createElement("li");
		item.textContent = text;
		list.append(item);
	}

	const actions = document.createElement("div");
	actions.className = "completion-actions";

	const closeButton = document.createElement("button");
	closeButton.type = "button";
	closeButton.textContent = "Start Playing";
	closeButton.addEventListener("click", onClose);

	actions.append(closeButton);
	card.append(title, list, actions);
	overlay.append(card);
	document.body.append(overlay);
	return { overlay, closeButton };
}
