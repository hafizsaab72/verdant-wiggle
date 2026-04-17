/**
 * levelGenerator.ts
 *
 * Procedurally generates solvable Snake-Slide puzzle levels.
 *
 * Each level ID maps deterministically to a unique puzzle via a seeded RNG,
 * so the same level always looks the same.  Difficulty ramps continuously:
 *
 *   Levels  1-5   → 6×6 grid, 2-3 snakes, no walls
 *   Levels  6-10  → 6×6 grid, 3-5 snakes, no walls
 *   Levels 11-20  → 8×8 grid, 4-6 snakes, scattered island walls
 *   Levels 21-35  → 8×8 grid, 5-8 snakes, shaped walls
 *   Levels 36-50  → 10×10 grid, 6-9 snakes, complex walls
 *   Levels 51+    → 10×10 grid, 7-12 snakes, dense walls
 *
 * Solvability guarantee: the generator validates every puzzle by simulating
 * all possible single-exit moves until either all snakes escape (solvable)
 * or no snake can move (deadlock).  Up to 120 randomised attempts are made
 * before falling back to a guaranteed-solvable minimal puzzle.
 */

import { Cell, Direction, Level, LevelSnake } from '../types';
import { SNAKE_PALETTE } from '../data/snakePalette';

// ─── Seeded RNG (Mulberry32) ─────────────────────────────────────────
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0xffffffff;
  };
}

function rInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Cell utilities ──────────────────────────────────────────────────
function inBounds(cell: Cell, gs: number): boolean {
  return cell.row >= 0 && cell.row < gs && cell.col >= 0 && cell.col < gs;
}
function cellEq(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}
function isWall(cell: Cell, walls: Cell[]): boolean {
  return walls.some(w => cellEq(w, cell));
}
function isOccupied(cell: Cell, snakes: LevelSnake[]): boolean {
  return snakes.some(s => s.segments.some(seg => cellEq(seg, cell)));
}

const DIRS: Direction[] = ['up', 'down', 'left', 'right'];

function delta(dir: Direction): Cell {
  switch (dir) {
    case 'up':    return { row: -1, col:  0 };
    case 'down':  return { row:  1, col:  0 };
    case 'left':  return { row:  0, col: -1 };
    case 'right': return { row:  0, col:  1 };
  }
}
function opposite(dir: Direction): Direction {
  switch (dir) {
    case 'up':    return 'down';
    case 'down':  return 'up';
    case 'left':  return 'right';
    case 'right': return 'left';
  }
}

// ─── Difficulty parameters ────────────────────────────────────────────
interface DiffParams {
  gridSize:   number;
  snakeCount: number;
  minLen:     number;
  maxLen:     number;
  wallCount:  number;
  wallStyle:  'none' | 'islands' | 'shaped' | 'complex';
}

function lerp(t: number, a: number, b: number): number {
  return Math.round(a + t * (b - a));
}

function getDifficultyParams(levelId: number): DiffParams {
  if (levelId <= 5) {
    const t = (levelId - 1) / 4;
    return { gridSize: 6, snakeCount: lerp(t, 2, 3), minLen: 2, maxLen: 3, wallCount: 0, wallStyle: 'none' };
  }
  if (levelId <= 10) {
    const t = (levelId - 6) / 4;
    return { gridSize: 6, snakeCount: lerp(t, 3, 5), minLen: 2, maxLen: 4, wallCount: 0, wallStyle: 'none' };
  }
  if (levelId <= 20) {
    const t = (levelId - 11) / 9;
    return { gridSize: 8, snakeCount: lerp(t, 4, 6), minLen: 2, maxLen: 4, wallCount: lerp(t, 2, 5), wallStyle: 'islands' };
  }
  if (levelId <= 35) {
    const t = (levelId - 21) / 14;
    return { gridSize: 8, snakeCount: lerp(t, 5, 8), minLen: 3, maxLen: 5, wallCount: lerp(t, 4, 8), wallStyle: 'shaped' };
  }
  if (levelId <= 50) {
    const t = (levelId - 36) / 14;
    return { gridSize: 10, snakeCount: lerp(t, 6, 9), minLen: 3, maxLen: 6, wallCount: lerp(t, 6, 12), wallStyle: 'complex' };
  }
  const extra = levelId - 51;
  return {
    gridSize:   10,
    snakeCount: Math.min(12, 7 + Math.floor(extra / 5)),
    minLen:     4,
    maxLen:     7,
    wallCount:  Math.min(18, 10 + Math.floor(extra / 4)),
    wallStyle:  'complex',
  };
}

// ─── Wall generation ──────────────────────────────────────────────────
function generateWalls(
  rng: () => number,
  gs: number,
  count: number,
  style: DiffParams['wallStyle'],
): Cell[] {
  if (count === 0 || style === 'none') return [];
  const walls: Cell[] = [];
  const occupied = new Set<string>();
  const key = (c: Cell) => `${c.row},${c.col}`;

  // Inner cells only (stay 1 cell away from edges so exits stay open)
  const validWall = (c: Cell) =>
    c.row > 0 && c.row < gs - 1 && c.col > 0 && c.col < gs - 1 && !occupied.has(key(c));

  const place = (c: Cell) => {
    if (!validWall(c)) return false;
    walls.push(c);
    occupied.add(key(c));
    return true;
  };

  if (style === 'islands') {
    // Small random 1-2 cell islands
    let attempts = 0;
    while (walls.length < count && attempts < 300) {
      attempts++;
      const r = rInt(rng, 1, gs - 2);
      const c = rInt(rng, 1, gs - 2);
      if (place({ row: r, col: c }) && rng() < 0.4 && walls.length < count) {
        // maybe extend one cell
        const d = DIRS[Math.floor(rng() * 4)];
        const d2 = delta(d);
        place({ row: r + d2.row, col: c + d2.col });
      }
    }
    return walls;
  }

  if (style === 'shaped') {
    // Mix of L-shapes and 2-cell bars
    let attempts = 0;
    while (walls.length < count && attempts < 400) {
      attempts++;
      const r = rInt(rng, 1, gs - 2);
      const c = rInt(rng, 1, gs - 2);
      const shape = rng();
      if (shape < 0.4) {
        // horizontal 2-bar
        place({ row: r, col: c });
        place({ row: r, col: c + 1 });
      } else if (shape < 0.7) {
        // vertical 2-bar
        place({ row: r, col: c });
        place({ row: r + 1, col: c });
      } else {
        // L-shape (3 cells)
        if (place({ row: r, col: c })) {
          place({ row: r, col: c + 1 });
          place({ row: r + 1, col: c });
        }
      }
    }
    return walls;
  }

  // 'complex' — larger features: cross centres, diagonal barriers, corner ornaments
  // First place some shaped features
  let attempts = 0;
  while (walls.length < count && attempts < 600) {
    attempts++;
    const r = rInt(rng, 2, gs - 3);
    const c = rInt(rng, 2, gs - 3);
    const shape = rng();
    if (shape < 0.25) {
      // 2×2 block
      place({ row: r,     col: c });
      place({ row: r,     col: c + 1 });
      place({ row: r + 1, col: c });
      place({ row: r + 1, col: c + 1 });
    } else if (shape < 0.50) {
      // Horizontal 3-bar
      for (let dc = -1; dc <= 1; dc++) place({ row: r, col: c + dc });
    } else if (shape < 0.75) {
      // Vertical 3-bar
      for (let dr = -1; dr <= 1; dr++) place({ row: r + dr, col: c });
    } else {
      // Plus shape (5 cells)
      place({ row: r, col: c });
      const dirs2 = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dr, dc] of dirs2) {
        place({ row: r + dr, col: c + dc });
      }
    }
  }
  return walls;
}

// ─── Can a snake exit? ────────────────────────────────────────────────
// mirrors computeSlideFrames logic, plus wall awareness
function canSnakeExit(
  snake:    LevelSnake,
  others:   LevelSnake[],
  gs:       number,
  walls:    Cell[],
): boolean {
  const d    = delta(snake.headDir);
  const head = snake.segments[snake.segments.length - 1];
  let   cur  = { row: head.row + d.row, col: head.col + d.col };
  let   steps = 0;

  while (inBounds(cur, gs)) {
    if (isWall(cur, walls)) return false;
    if (others.some(o => o.id !== snake.id && o.segments.some(s => cellEq(s, cur)))) return false;
    cur = { row: cur.row + d.row, col: cur.col + d.col };
    steps++;
  }
  return steps > 0; // head must have at least 1 valid step before exiting
}

// ─── Solvability check (greedy BFS over exit orderings) ───────────────
// Repeatedly removes any snake that can currently exit. Returns true if
// all snakes eventually exit.  This is a sound but incomplete check for
// the general case; it misses levels where a specific ordering is needed
// — but combined with retry logic that's fine for our generator.
function isSolvable(snakes: LevelSnake[], gs: number, walls: Cell[]): boolean {
  let remaining = [...snakes];
  const MAX_ITER = snakes.length * snakes.length + 2;
  let iter = 0;
  while (remaining.length > 0 && iter < MAX_ITER) {
    iter++;
    const freed = remaining.filter(s => canSnakeExit(s, remaining, gs, walls));
    if (freed.length === 0) return false;
    remaining = remaining.filter(s => s.id !== freed[0].id);
  }
  return remaining.length === 0;
}

// ─── Place one straight snake ─────────────────────────────────────────
function tryPlaceSnake(
  rng:    () => number,
  gs:     number,
  len:    number,
  dir:    Direction,
  placed: LevelSnake[],
  walls:  Cell[],
  id:     string,
  color:  string,
  dark:   string,
): LevelSnake | null {
  const bodyDir = opposite(dir); // body extends away from head
  const bd = delta(bodyDir);

  // Generate all valid head positions for this dir
  const candidates: Cell[] = [];
  for (let r = 0; r < gs; r++) {
    for (let c = 0; c < gs; c++) {
      const head = { row: r, col: c };
      if (isWall(head, walls)) continue;
      if (isOccupied(head, placed)) continue;

      // Head must NOT be at the exit edge (needs ≥1 step)
      const d = delta(dir);
      const nextStep = { row: r + d.row, col: c + d.col };
      if (!inBounds(nextStep, gs)) continue; // head is at the exit edge — skip

      // Build body going in bodyDir
      const segs: Cell[] = [head];
      let ok = true;
      for (let i = 1; i < len; i++) {
        const next = { row: segs[i - 1].row + bd.row, col: segs[i - 1].col + bd.col };
        if (!inBounds(next, gs) || isWall(next, walls) || isOccupied(next, placed) ||
            segs.some(s => cellEq(s, next))) {
          ok = false;
          break;
        }
        segs.push(next);
      }
      if (!ok) continue;

      // Reverse so that tail=segs[0], head=segs[last]
      const reversed = [...segs].reverse();
      candidates.push(reversed[reversed.length - 1]); // store head to identify later
      // We'll actually store the full snake in a map
      candidates.push(...[]); // placeholder; use separate map below
    }
  }

  // Rebuild without placeholder trick
  const fullCandidates: LevelSnake[] = [];
  for (let r = 0; r < gs; r++) {
    for (let c = 0; c < gs; c++) {
      const head = { row: r, col: c };
      if (isWall(head, walls) || isOccupied(head, placed)) continue;
      const d = delta(dir);
      const nextStep = { row: r + d.row, col: c + d.col };
      if (!inBounds(nextStep, gs)) continue;

      const segs: Cell[] = [head];
      let ok = true;
      for (let i = 1; i < len; i++) {
        const next = { row: segs[i - 1].row + bd.row, col: segs[i - 1].col + bd.col };
        if (!inBounds(next, gs) || isWall(next, walls) || isOccupied(next, placed) ||
            segs.some(s => cellEq(s, next))) {
          ok = false;
          break;
        }
        segs.push(next);
      }
      if (!ok) continue;

      // tail → head order
      fullCandidates.push({
        id, color, darkColor: dark,
        segments: segs.reverse(),
        headDir: dir,
      });
    }
  }

  if (fullCandidates.length === 0) return null;
  return fullCandidates[Math.floor(rng() * fullCandidates.length)];
}

// ─── Main generator ───────────────────────────────────────────────────
export function generateLevel(levelId: number): Level {
  const baseSeed = (levelId * 48271 + 16807) >>> 0;

  const params = getDifficultyParams(levelId);
  const { gridSize: gs, snakeCount, minLen, maxLen, wallCount, wallStyle } = params;

  const COLOR_IDS = ['green','red','blue','orange','purple','cyan','pink','yellow',
                     'lime','teal','amber','violet'];

  for (let attempt = 0; attempt < 120; attempt++) {
    const rng   = createRng(baseSeed + attempt * 7919);
    const walls = generateWalls(rng, gs, wallCount, wallStyle);

    // Shuffle palette so colors vary per attempt
    const palette = shuffle([...SNAKE_PALETTE], rng);
    const dirs    = shuffle([...DIRS, ...DIRS, ...DIRS], rng); // weighted random dirs

    const placed: LevelSnake[] = [];
    let paletteIdx = 0;

    for (let i = 0; i < snakeCount; i++) {
      const len     = rInt(rng, minLen, maxLen);
      const dir     = dirs[i % dirs.length];
      const cid     = COLOR_IDS[paletteIdx % COLOR_IDS.length];
      const col     = palette[paletteIdx % palette.length];
      paletteIdx++;

      const snake = tryPlaceSnake(rng, gs, len, dir, placed, walls, cid, col.fill, col.dark);
      if (snake) placed.push(snake);
    }

    if (placed.length < 2) continue; // need at least 2 snakes
    if (!isSolvable(placed, gs, walls)) continue;

    return {
      id:       levelId,
      gridSize: gs,
      snakes:   placed,
      walls,
      mapShape: wallStyle === 'none' ? 'rect' : wallStyle,
    };
  }

  // ─── Guaranteed fallback: 2 snakes, no walls ───────────────────────
  const rng2  = createRng(baseSeed + 999999);
  const half  = Math.floor(gs / 2);
  const snake1: LevelSnake = {
    id: 'green', color: SNAKE_PALETTE[0].fill, darkColor: SNAKE_PALETTE[0].dark,
    segments: [{ row: half, col: 0 }, { row: half, col: 1 }],
    headDir: 'right',
  };
  const snake2: LevelSnake = {
    id: 'red', color: SNAKE_PALETTE[1].fill, darkColor: SNAKE_PALETTE[1].dark,
    segments: [{ row: half + 2, col: 0 }, { row: half + 2, col: 1 }],
    headDir: 'right',
  };
  return { id: levelId, gridSize: gs, snakes: [snake1, snake2], walls: [], mapShape: 'rect' };
}

// ─── Map shape name (used for LevelSelect badge) ──────────────────────
export function difficultyLabel(levelId: number): string {
  if (levelId <= 5)  return 'Beginner';
  if (levelId <= 10) return 'Easy';
  if (levelId <= 20) return 'Medium';
  if (levelId <= 35) return 'Hard';
  if (levelId <= 50) return 'Expert';
  return 'Master';
}

export const TOTAL_GENERATED_LEVELS = 999; // effectively infinite
