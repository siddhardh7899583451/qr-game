import { readBestTimeSeconds } from "../game/gameState";
import { DEFAULT_LEVELS, type DefaultLevel } from "../levels/defaultLevels";

type LevelProgress = {
	status: HTMLSpanElement;
	completed: boolean;
	bestTime: number | undefined;
};

export class LevelBrowser {
	public readonly element: HTMLElement;
	private readonly progress = new Map<string, LevelProgress>();

	public constructor(
		onSelect: (level: DefaultLevel) => void,
		onStorageError: (message: string) => void,
	) {
		const section = document.createElement("section");
		section.className = "level-browser";
		section.setAttribute("aria-labelledby", "campaign-title");
		const heading = document.createElement("h2");
		heading.id = "campaign-title";
		heading.textContent = "Default Levels";
		const description = document.createElement("p");
		description.textContent =
			"Choose from 100 handcrafted seed challenges, from Easy to Nightmare.";
		const list = document.createElement("ol");
		list.className = "campaign-level-list";
		list.setAttribute("aria-label", "Campaign levels");
		let storage: Storage | undefined;
		try {
			storage = window.localStorage;
		} catch (error) {
			onStorageError(
				error instanceof Error
					? `Campaign progress could not be loaded: ${error.message}`
					: "Campaign progress could not be loaded.",
			);
		}

		for (const level of DEFAULT_LEVELS) {
			const item = document.createElement("li");
			const button = document.createElement("button");
			button.type = "button";
			button.className = "campaign-level";
			button.setAttribute(
				"aria-label",
				`Level ${level.id.slice(-3)}: ${level.name}, ${level.difficulty}`,
			);
			const name = document.createElement("span");
			name.className = "campaign-level-name";
			name.textContent = `${level.id.slice(-3)} · ${level.name}`;
			const badge = document.createElement("span");
			badge.className = `difficulty-badge difficulty-${level.difficulty}`;
			badge.textContent = level.difficulty;
			const status = document.createElement("span");
			status.className = "campaign-level-progress";
			button.append(name, badge, status);
			button.addEventListener("click", () => onSelect(level));
			item.append(button);
			list.append(item);

			let bestTime: number | undefined;
			if (storage !== undefined) {
				try {
					bestTime = readBestTimeSeconds(
						storage,
						"",
						level.difficulty,
						level.id,
					);
				} catch (error) {
					onStorageError(
						error instanceof Error
							? `Campaign progress could not be loaded: ${error.message}`
							: "Campaign progress could not be loaded.",
					);
					storage = undefined;
				}
			}
			this.progress.set(level.id, {
				status,
				completed: bestTime !== undefined,
				bestTime,
			});
			this.renderProgress(status, bestTime !== undefined, bestTime);
		}

		section.append(heading, description, list);
		this.element = section;
	}

	public updateProgress(
		levelId: string,
		bestTime: number | undefined,
		completed: boolean,
	): void {
		const progress = this.progress.get(levelId);
		if (!progress) {
			return;
		}
		if (completed) {
			progress.completed = true;
		}
		if (
			bestTime !== undefined &&
			(progress.bestTime === undefined || bestTime < progress.bestTime)
		) {
			progress.bestTime = bestTime;
		}
		this.renderProgress(progress.status, progress.completed, progress.bestTime);
	}

	private renderProgress(
		status: HTMLSpanElement,
		completed: boolean,
		bestTime: number | undefined,
	): void {
		if (!completed) {
			status.textContent = "Not completed";
			return;
		}
		if (bestTime === undefined) {
			status.textContent = "Completed";
			return;
		}
		const minutes = Math.floor(bestTime / 60);
		const seconds = Math.floor(bestTime % 60)
			.toString()
			.padStart(2, "0");
		status.textContent = `Completed · Best ${minutes}:${seconds}`;
	}
}
