const directionButtons = [
	{ label: "Up", direction: "up" },
	{ label: "Left", direction: "left" },
	{ label: "Down", direction: "down" },
	{ label: "Right", direction: "right" },
] as const;

export function addDpadControls(
	controlsRoot: HTMLElement,
	onScanNew: () => void,
): void {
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
			window.dispatchEvent(
				new CustomEvent("qr-control", { detail: { direction, pressed: true } }),
			);
		});
		const stop = (): void => {
			window.dispatchEvent(
				new CustomEvent("qr-control", {
					detail: { direction, pressed: false },
				}),
			);
		};
		button.addEventListener("pointerup", stop);
		button.addEventListener("pointercancel", stop);
		button.addEventListener("lostpointercapture", stop);
		dpad.append(button);
	}

	const scanNew = document.createElement("button");
	scanNew.type = "button";
	scanNew.className = "scan-new-button";
	scanNew.textContent = "Scan New QR";
	scanNew.addEventListener("click", onScanNew);
	controlsRoot.append(dpad, scanNew);
}
