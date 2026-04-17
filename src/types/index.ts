// ─── Grid & Cells ──────────────────────────────────────────────────
export interface Cell {
  row: number;
  col: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

// ─── Snakes ────────────────────────────────────────────────────────
// segments: ordered tail → head
// headDir:  the direction the snake slides when tapped (fixed per level)
export interface LevelSnake {
  id: string;
  color: string;
  darkColor: string;
  segments: Cell[];
  headDir: Direction;
}

// ─── Levels ────────────────────────────────────────────────────────
export interface Level {
  id: number;
  gridSize: number;
  snakes: LevelSnake[];
  walls?: Cell[];          // blocked cells (walls/obstacles)
  inactiveCells?: Cell[];  // cells outside the board shape (hidden, block movement)
  mapShape?: string;       // e.g. 'rect' | 'L' | 'T' | 'cross' | 'plus' | 'heart'
}

// ─── Runtime ───────────────────────────────────────────────────────
export interface GameSnake extends LevelSnake {
  segments: Cell[];
}

export type GridCell = { snakeId: string } | null;
export type Grid = GridCell[][];

// ─── Progress / Store ──────────────────────────────────────────────
export interface LevelProgress {
  stars: number;
  bestMoves: number;
  completed: boolean;
}

export interface GameSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  colorBlindMode: boolean;
}

// ─── Navigation ────────────────────────────────────────────────────
export type RootStackParamList = {
  Splash: undefined;
  Home: undefined;
  LevelSelect: undefined;
  Game: { levelId: number };
  LevelComplete: { levelId: number; moves: number; stars: number };
  Settings: undefined;
};
