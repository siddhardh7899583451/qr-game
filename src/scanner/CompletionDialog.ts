export type CompletionDialogElements = {
	overlay: HTMLElement;
	title: HTMLHeadingElement;
	summary: HTMLParagraphElement;
	replayButton: HTMLButtonElement;
};

export function createCompletionDialog(
	onShare: () => void,
	onReplay: () => void,
	onScanNext: () => void,
): CompletionDialogElements {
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
	share.addEventListener("click", onShare);
	const replay = document.createElement("button");
	replay.type = "button";
	replay.textContent = "Replay";
	replay.addEventListener("click", onReplay);
	const nextQr = document.createElement("button");
	nextQr.type = "button";
	nextQr.textContent = "Scan Next QR";
	nextQr.addEventListener("click", () => {
		overlay.hidden = true;
		onScanNext();
	});
	actions.append(share, replay, nextQr);
	card.append(title, summary, actions);
	overlay.append(card);
	document.body.append(overlay);
	return { overlay, title, summary, replayButton: replay };
}
