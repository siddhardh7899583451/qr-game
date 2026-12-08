export type GridPosition = {
	row: number;
	col: number;
};

export type Grid = boolean[][];

function inBounds(grid: Grid, position: GridPosition): boolean {
	return (
		position.row >= 0 &&
		position.row < grid.length &&
		position.col >= 0 &&
		position.col < (grid[position.row]?.length ?? 0)
	);
}

export function getReachablePositions(
	grid: Grid,
	start: GridPosition,
): GridPosition[] {
	if (!inBounds(grid, start) || grid[start.row]?.[start.col] === true) {
		return [];
	}
	const visited = new Set<string>();
	const queue: GridPosition[] = [start];
	visited.add(`${start.row}:${start.col}`);

	for (let index = 0; index < queue.length; index += 1) {
		const current = queue[index];
		if (current === undefined) {
			continue;
		}
		const neighbors: GridPosition[] = [
			{ row: current.row - 1, col: current.col },
			{ row: current.row + 1, col: current.col },
			{ row: current.row, col: current.col - 1 },
			{ row: current.row, col: current.col + 1 },
		];
		for (const neighbor of neighbors) {
			const key = `${neighbor.row}:${neighbor.col}`;
			if (!inBounds(grid, neighbor) || visited.has(key)) {
				continue;
			}
			if (grid[neighbor.row]?.[neighbor.col] === true) {
				continue;
			}
			visited.add(key);
			queue.push(neighbor);
		}
	}
	return queue;
}

export function isSolvable(
	grid: Grid,
	start: GridPosition,
	goal: GridPosition,
): boolean {
	return getReachablePositions(grid, start).some(
		(position) => position.row === goal.row && position.col === goal.col,
	);
}

export function findPath(
	grid: Grid,
	start: GridPosition,
	goal: GridPosition,
): GridPosition[] | undefined {
	if (
		!inBounds(grid, start) ||
		!inBounds(grid, goal) ||
		grid[start.row]?.[start.col] === true ||
		grid[goal.row]?.[goal.col] === true
	) {
		return undefined;
	}

	const startKey = `${start.row}:${start.col}`;
	const goalKey = `${goal.row}:${goal.col}`;
	const queue: GridPosition[] = [start];
	const parents = new Map<string, string | undefined>([[startKey, undefined]]);

	for (let index = 0; index < queue.length; index += 1) {
		const current = queue[index];
		if (!current) {
			continue;
		}
		const currentKey = `${current.row}:${current.col}`;
		if (currentKey === goalKey) {
			const path: GridPosition[] = [];
			let key: string | undefined = goalKey;
			while (key !== undefined) {
				const [rowText, colText] = key.split(":");
				const row = Number(rowText);
				const col = Number(colText);
				path.push({ row, col });
				key = parents.get(key);
			}
			return path.reverse();
		}

		const neighbors: GridPosition[] = [
			{ row: current.row - 1, col: current.col },
			{ row: current.row + 1, col: current.col },
			{ row: current.row, col: current.col - 1 },
			{ row: current.row, col: current.col + 1 },
		];
		for (const neighbor of neighbors) {
			const neighborKey = `${neighbor.row}:${neighbor.col}`;
			if (
				!inBounds(grid, neighbor) ||
				parents.has(neighborKey) ||
				grid[neighbor.row]?.[neighbor.col] === true
			) {
				continue;
			}
			parents.set(neighborKey, currentKey);
			queue.push(neighbor);
		}
	}
	return undefined;
}

export function carveOneTileCorridor(
	grid: Grid,
	start: GridPosition,
	goal: GridPosition,
): Grid {
	const result = grid.map((row) => [...row]);
	if (isSolvable(result, start, goal)) {
		return result;
	}

	let row = start.row;
	let col = start.col;
	while (row !== goal.row) {
		row += row < goal.row ? 1 : -1;
		const currentRow = result[row];
		if (currentRow !== undefined && col < currentRow.length) {
			currentRow[col] = false;
		}
	}
	while (col !== goal.col) {
		col += col < goal.col ? 1 : -1;
		const currentRow = result[row];
		if (currentRow !== undefined && col >= 0 && col < currentRow.length) {
			currentRow[col] = false;
		}
	}
	return result;
}
