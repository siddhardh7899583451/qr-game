import { readBestTimeSeconds, readPerfectClear } from "../game/gameState";
import { readProgressProfile } from "../game/progress";
import { DIFFICULTIES } from "../generator/levelGenerator";
import { DEFAULT_LEVELS, type DefaultLevel } from "../levels/defaultLevels";

type LevelProgress = {
	status: HTMLSpanElement;
	completed: boolean;
	bestTime: number | undefined;
	perfectClear: boolean;
};

export class LevelBrowser {
	public readonly element: HTMLElement;
	private readonly progress = new Map<string, LevelProgress>();
	private readonly items: HTMLLIElement[] = [];
	private readonly search: HTMLInputElement;
	private readonly filter: HTMLSelectElement;
	private readonly summary: HTMLParagraphElement;
	private readonly progressBar: HTMLProgressElement;
	private readonly emptyMessage: HTMLParagraphElement;

	public constructor(
		onSelect: (level: DefaultLevel) => void,
		onStorageError: (message: string) => void,
	) {
		const section = document.createElement("section");
		section.className = "level-browser";
		section.setAttribute("aria-labelledby", "campaign-title");
		const heading = document.createElement("h2");
		heading.id = "campaign-title";
		heading.textContent = "100-Level Campaign";
		const description = document.createElement("p");
		description.textContent =
			"Choose a deterministic level. Search by number or name, or filter by difficulty.";
		const tools = document.createElement("div");
		tools.className = "campaign-tools";
		this.search = document.createElement("input");
		this.search.type = "search";
		this.search.placeholder = "Search level number or name";
		this.search.setAttribute("aria-label", "Search campaign levels");
		this.search.addEventListener("input", () => this.applyFilters());
		this.filter = document.createElement("select");
		this.filter.setAttribute("aria-label", "Filter campaign by difficulty");
		const allOption = document.createElement("option");
		allOption.value = "all";
		allOption.textContent = "All difficulties";
		this.filter.append(allOption);
		for (const difficulty of DIFFICULTIES) {
			const option = document.createElement("option");
			option.value = difficulty.value;
			option.textContent = difficulty.label;
			this.filter.append(option);
		}
		this.filter.addEventListener("change", () => this.applyFilters());
		tools.append(this.search, this.filter);
		this.summary = document.createElement("p");
		this.summary.className = "campaign-summary";
		this.progressBar = document.createElement("progress");
		this.progressBar.className = "campaign-progress";
		this.progressBar.max = DEFAULT_LEVELS.length;
		this.progressBar.setAttribute("aria-label", "Campaign completion");
		this.emptyMessage = document.createElement("p");
		this.emptyMessage.className = "campaign-empty";
		this.emptyMessage.hidden = true;
		this.emptyMessage.setAttribute("role", "status");
		const list = document.createElement("ol");
		list.className = "campaign-level-list";
		list.setAttribute("aria-label", "Campaign levels");
		let storage: Storage | undefined;
		let completedCampaignLevels = new Set<string>();
		try {
			storage = window.localStorage;
			completedCampaignLevels = new Set(
				readProgressProfile(storage).campaignLevelIds,
			);
		} catch (error) {
			onStorageError(
				error instanceof Error
					? `Campaign progress could not be loaded: ${error.message}`
					: "Campaign progress could not be loaded.",
			);
		}

		for (const level of DEFAULT_LEVELS) {
			const item = document.createElement("li");
			item.dataset.name = level.name.toLocaleLowerCase();
			item.dataset.number = level.id.slice(-3);
			item.dataset.difficulty = level.difficulty;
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
			this.items.push(item);

			let bestTime: number | undefined;
			let perfectClear = false;
			if (storage !== undefined) {
				try {
					bestTime = readBestTimeSeconds(
						storage,
						"",
						level.difficulty,
						level.id,
					);
					perfectClear = readPerfectClear(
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
				completed:
					bestTime !== undefined || completedCampaignLevels.has(level.id),
				bestTime,
				perfectClear,
			});
			this.renderProgress(
				status,
				bestTime !== undefined || completedCampaignLevels.has(level.id),
				bestTime,
				perfectClear,
			);
		}

		section.append(
			heading,
			description,
			tools,
			this.summary,
			this.progressBar,
			this.emptyMessage,
			list,
		);
		this.element = section;
		this.updateSummary();
	}

	public updateProgress(
		levelId: string,
		bestTime: number | undefined,
		completed: boolean,
		perfectClear: boolean,
	): void {
		const progress = this.progress.get(levelId);
		if (!progress) {
			return;
		}
		progress.completed ||= completed;
		progress.perfectClear ||= perfectClear;
		if (
			bestTime !== undefined &&
			(progress.bestTime === undefined || bestTime < progress.bestTime)
		) {
			progress.bestTime = bestTime;
		}
		this.renderProgress(
			progress.status,
			progress.completed,
			progress.bestTime,
			progress.perfectClear,
		);
		this.updateSummary();
	}

	public reloadProgress(): void {
		try {
			const storage = window.localStorage;
			const completedCampaignLevels = new Set(
				readProgressProfile(storage).campaignLevelIds,
			);
			for (const level of DEFAULT_LEVELS) {
				const progress = this.progress.get(level.id);
				if (!progress) continue;
				const bestTime = readBestTimeSeconds(
					storage,
					"",
					level.difficulty,
					level.id,
				);
				const perfectClear = readPerfectClear(
					storage,
					"",
					level.difficulty,
					level.id,
				);
				progress.completed =
					bestTime !== undefined || completedCampaignLevels.has(level.id);
				progress.bestTime = bestTime;
				progress.perfectClear = perfectClear;
				this.renderProgress(
					progress.status,
					progress.completed,
					progress.bestTime,
					progress.perfectClear,
				);
			}
			this.updateSummary();
		} catch {
			// Keep the last rendered campaign status if browser storage is unavailable.
		}
	}

	private renderProgress(
		status: HTMLSpanElement,
		completed: boolean,
		bestTime: number | undefined,
		perfectClear: boolean,
	): void {
		if (!completed) {
			status.textContent = "Not completed";
			return;
		}
		const star = perfectClear ? " ★ Perfect" : "";
		if (bestTime === undefined) {
			status.textContent = `Completed${star}`;
			return;
		}
		const minutes = Math.floor(bestTime / 60);
		const seconds = Math.floor(bestTime % 60)
			.toString()
			.padStart(2, "0");
		status.textContent = `Completed${star} · Best ${minutes}:${seconds}`;
	}

	private applyFilters(): void {
		const query = this.search.value.trim().toLocaleLowerCase();
		const difficulty = this.filter.value;
		let visibleCount = 0;
		for (const item of this.items) {
			const matchesText =
				query.length === 0 ||
				`${item.dataset.number} ${item.dataset.name}`.includes(query);
			const matchesDifficulty =
				difficulty === "all" || item.dataset.difficulty === difficulty;
			item.hidden = !matchesText || !matchesDifficulty;
			visibleCount += Number(!item.hidden);
		}
		this.emptyMessage.textContent = `No campaign levels match “${this.search.value.trim()}” and the selected difficulty.`;
		this.emptyMessage.hidden = visibleCount > 0;
	}

	private updateSummary(): void {
		let completed = 0;
		let perfect = 0;
		for (const progress of this.progress.values()) {
			completed += Number(progress.completed);
			perfect += Number(progress.perfectClear);
		}
		this.summary.textContent = `${completed}/100 completed · ${perfect} perfect clears`;
		this.progressBar.value = completed;
		this.progressBar.setAttribute(
			"aria-valuetext",
			`${completed} of ${DEFAULT_LEVELS.length} levels completed`,
		);
	}
}
