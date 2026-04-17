import { Cell, Direction, GameSnake, Grid, GridCell, Level } from '../types';

// ─── Build grid from current snakes ────────────────────────────────
export function buildGrid(gridSize: number, snakes: GameSnake[]): Grid {
  const grid: Grid = Array.from({ length: gridSize }, () =>
    Array<GridCell>(gridSize).fill(null)
  );
  for (const snake of snakes) {
    for (const cell of snake.segments) {
      if (cell.row >= 0 && cell.row < gridSize && cell.col >= 0 && cell.col < gridSize) {
        grid[cell.row][cell.col] = { snakeId: snake.id };
      }
    }
  }
  return grid;
}

// ─── Direction delta ────────────────────────────────────────────────
export function deltaForDirection(dir: Direction): Cell {
  switch (dir) {
    case 'up':    return { row: -1, col:  0 };
    case 'down':  return { row:  1, col:  0 };
    case 'left':  return { row:  0, col: -1 };
    case 'right': return { row:  0, col:  1 };
  }
}

// ─── Core: compute animation frames for a tap ──────────────────────
// Returns an array of segment-position snapshots (one per step),
// or null if the path is blocked by another snake or a wall.
// Each step: head advances one cell, tail cell is freed.
export function computeSlideFrames(
  snake:    GameSnake,
  allSnakes: GameSnake[],
  gridSize: number,
  walls:    Cell[] = [],
): Cell[][] | null {
  const delta  = deltaForDirection(snake.headDir);
  const head   = snake.segments[snake.segments.length - 1];

  // Walk cells from head+1 toward the edge, checking for blockers.
  const steps: Cell[] = [];
  let cursor: Cell = { row: head.row + delta.row, col: head.col + delta.col };

  while (cursor.row >= 0 && cursor.row < gridSize &&
         cursor.col >= 0 && cursor.col < gridSize) {
    // Check wall collision
    if (walls.some(w => w.row === cursor.row && w.col === cursor.col)) {
      return null; // BLOCKED by wall
    }
    // Check whether this cell is occupied by a DIFFERENT snake.
    for (const other of allSnakes) {
      if (other.id === snake.id) continue;
      if (other.segments.some(s => s.row === cursor.row && s.col === cursor.col)) {
        return null; // BLOCKED by snake
      }
    }
    steps.push({ ...cursor });
    cursor = { row: cursor.row + delta.row, col: cursor.col + delta.col };
  }

  if (steps.length === 0) return null; // nowhere to go (head at edge)

  // Generate one animation frame per step (slide body, grow head, shrink tail).
  const frames: Cell[][] = [];
  let current = [...snake.segments];

  for (const newHead of steps) {
    current = [...current.slice(1), newHead];
    frames.push([...current]);
  }

  return frames;
}

// ─── Find snake at a given board pixel position ─────────────────────
export function snakeAtBoardPosition(
  x: number,
  y: number,
  snakes: GameSnake[],
  cellSize: number
): GameSnake | null {
  const col = Math.floor(x / cellSize);
  const row = Math.floor(y / cellSize);
  for (const snake of snakes) {
    if (snake.segments.some(s => s.row === row && s.col === col)) {
      return snake;
    }
  }
  return null;
}

// ─── Deep-clone snakes (for restart) ────────────────────────────────
export function cloneSnakes(snakes: GameSnake[]): GameSnake[] {
  return snakes.map(s => ({ ...s, segments: s.segments.map(c => ({ ...c })) }));
}

// ─── Stars calculation ───────────────────────────────────────────────
// par = total snakes (minimum 1 tap per snake)
export function calculateStars(taps: number, snakeCount: number): number {
  if (taps <= snakeCount)         return 3;
  if (taps <= snakeCount + 2)     return 2;
  return 1;
}
