import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LevelProgress, GameSettings } from '../types';
import { TOTAL_LEVELS } from '../data/levels';

const PROGRESS_KEY = '@vw_progress_v3';
const SETTINGS_KEY = '@vw_settings_v3';

// Don't pre-populate all 999 entries — just return defaults on demand
const defaultProgress = (): Record<number, LevelProgress> => ({});

const defaultSettings: GameSettings = {
  soundEnabled:   true,
  hapticsEnabled: true,
  colorBlindMode: false,
};

interface GameStore {
  progress: Record<number, LevelProgress>;
  settings: GameSettings;
  isLoaded: boolean;
  loadFromStorage: () => Promise<void>;
  recordLevelComplete: (levelId: number, moves: number, stars: number) => void;
  resetAllProgress: () => void;
  isLevelUnlocked: (levelId: number) => boolean;
  updateSettings: (partial: Partial<GameSettings>) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  progress: defaultProgress(),
  settings: defaultSettings,
  isLoaded: false,

  loadFromStorage: async () => {
    try {
      const [rawP, rawS] = await Promise.all([
        AsyncStorage.getItem(PROGRESS_KEY),
        AsyncStorage.getItem(SETTINGS_KEY),
      ]);
      set({
        progress: rawP ? JSON.parse(rawP) : defaultProgress(),
        settings: rawS ? JSON.parse(rawS) : defaultSettings,
        isLoaded: true,
      });
    } catch {
      set({ isLoaded: true });
    }
  },

  recordLevelComplete: (levelId, moves, stars) => {
    const cur = get().progress[levelId];
    const updated: LevelProgress = {
      completed: true,
      stars:     Math.max(cur?.stars ?? 0, stars),
      bestMoves: cur?.bestMoves && cur.bestMoves > 0
        ? Math.min(cur.bestMoves, moves)
        : moves,
    };
    const newP = { ...get().progress, [levelId]: updated };
    set({ progress: newP });
    AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(newP)).catch(() => {});
  },

  resetAllProgress: () => {
    const fresh = defaultProgress();
    set({ progress: fresh });
    AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(fresh)).catch(() => {});
  },

  isLevelUnlocked: (levelId) => {
    if (levelId === 1) return true;
    // First 3 levels always unlocked so players can jump in immediately
    if (levelId <= 3) return true;
    return get().progress[levelId - 1]?.completed === true;
  },

  updateSettings: (partial) => {
    const newS = { ...get().settings, ...partial };
    set({ settings: newS });
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newS)).catch(() => {});
  },
}));
