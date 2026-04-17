/**
 * levels.ts — dynamic level source
 *
 * Most levels are procedurally generated via levelGenerator.ts.
 * A handful of special handcrafted levels are defined here and take
 * priority over the procedural generator for their IDs.
 *
 * Total available levels: TOTAL_LEVELS (999 by default).
 */

import { Level } from '../types';
import { generateLevel, TOTAL_GENERATED_LEVELS } from '../engine/levelGenerator';

// ─── Handcrafted special levels ───────────────────────────────────────

/**
 * Level 7 — Heart shape (8×8 grid)
 *
 * Active cells form a heart.  Inactive cells (outside the heart) are
 * treated as walls for movement and hidden visually.
 *
 * Heart layout (X = active, . = inactive):
 *   Row 0:  . X X . . X X .
 *   Row 1:  X X X X X X X X
 *   Row 2:  X X X X X X X X
 *   Row 3:  X X X X X X X X
 *   Row 4:  . X X X X X X .
 *   Row 5:  . . X X X X . .
 *   Row 6:  . . . X X . . .
 *   Row 7:  . . . . . . . .
 *
 * Snakes:
 *   Blue   [tail→head]: (3,1)→(2,1)→(1,1)  headDir:up    → exits top
 *   Red    [tail→head]: (1,2)→(1,3)→(1,4)  headDir:right → exits right
 *   Orange [tail→head]: (3,5)→(3,4)→(3,3)  headDir:left  → exits left
 *
 * One valid solution: Blue ↑ → Orange ← → Red →
 */
const HEART_LEVEL: Level = {
  id: 7,
  gridSize: 8,
  mapShape: 'heart',
  snakes: [
    {
      id: 'blue',
      color: '#1E88E5', darkColor: '#0D47A1',
      segments: [{ row: 3, col: 1 }, { row: 2, col: 1 }, { row: 1, col: 1 }],
      headDir: 'up',
    },
    {
      id: 'red',
      color: '#E53935', darkColor: '#B71C1C',
      segments: [{ row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 }],
      headDir: 'right',
    },
    {
      id: 'orange',
      color: '#FB8C00', darkColor: '#E65100',
      segments: [{ row: 3, col: 5 }, { row: 3, col: 4 }, { row: 3, col: 3 }],
      headDir: 'left',
    },
  ],
  walls: [],
  inactiveCells: [
    // Row 0: inactive 0, 3, 4, 7  (bumps at cols 1,2 and 5,6)
    { row: 0, col: 0 }, { row: 0, col: 3 }, { row: 0, col: 4 }, { row: 0, col: 7 },
    // Rows 1-3: all active
    // Row 4: inactive 0, 7
    { row: 4, col: 0 }, { row: 4, col: 7 },
    // Row 5: inactive 0, 1, 6, 7
    { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 5, col: 6 }, { row: 5, col: 7 },
    // Row 6: inactive 0, 1, 2, 5, 6, 7
    { row: 6, col: 0 }, { row: 6, col: 1 }, { row: 6, col: 2 },
    { row: 6, col: 5 }, { row: 6, col: 6 }, { row: 6, col: 7 },
    // Row 7: all inactive
    { row: 7, col: 0 }, { row: 7, col: 1 }, { row: 7, col: 2 }, { row: 7, col: 3 },
    { row: 7, col: 4 }, { row: 7, col: 5 }, { row: 7, col: 6 }, { row: 7, col: 7 },
  ],
};

// Handcrafted levels — these override the procedural generator for their IDs
const HANDCRAFTED: Record<number, Level> = {
  7: HEART_LEVEL,
};

// ─── Level cache ──────────────────────────────────────────────────────
const cache = new Map<number, Level>();

export function getLevelById(id: number): Level | undefined {
  if (id < 1 || id > TOTAL_GENERATED_LEVELS) return undefined;
  // Handcrafted levels take priority over the procedural generator
  if (HANDCRAFTED[id]) return HANDCRAFTED[id];
  if (!cache.has(id)) {
    cache.set(id, generateLevel(id));
  }
  return cache.get(id)!;
}

export const TOTAL_LEVELS = TOTAL_GENERATED_LEVELS;

// For LevelSelectScreen — we expose a slice of IDs rather than all levels
export function getLevelRange(from: number, to: number): Level[] {
  const result: Level[] = [];
  for (let i = from; i <= Math.min(to, TOTAL_LEVELS); i++) {
    const l = getLevelById(i);
    if (l) result.push(l);
  }
  return result;
}
