import { Platform } from 'react-native';
export { SNAKE_PALETTE } from '../data/snakePalette';

// ─── Clean Minimalist Tactile — 3-Color System ───────────────────────────────
export const Colors = {
  // Backgrounds
  bgPrimary:   '#E8F4F8',   // Main screen background (soft cool cyan-grey)
  bgSecondary: '#D4E9F0',   // Slightly darker (grid cells, secondary surfaces)
  bgBoard:     '#E1EEF3',   // Board container (frames the play area)
  cellOdd:     '#E8F4F8',   // Checkerboard cell A
  cellEven:    '#E6F2F6',   // Checkerboard cell B (2% contrast)

  // Accent — coral-red (only active snake + key UI)
  accentPrimary:       '#FF5757',
  accentSecondary:     '#FFB4B4',
  accentSecondaryFaded:'rgba(255, 180, 180, 0.60)',

  // Text — deep slate blue tones (never pure black)
  textPrimary:   '#2A4365',
  textSecondary: '#5A7090',

  // Glass effect
  glassBg:     'rgba(255, 255, 255, 0.20)',
  glassBorder: 'rgba(255, 255, 255, 0.30)',

  // Wall / obstacle
  wallBg:    '#2A4365',
  wallBorder:'#1A2F4A',
  wallInset: 'rgba(255,255,255,0.12)',

  // Rating stars
  starGold:  '#FFD600',
  starEmpty: '#D4E9F0',

  // Feedback
  success: '#00C853',
  error:   '#FF5757',

  // ─── Legacy aliases (keeps other screens compiling) ──────────────────
  primary:       '#2A4365',
  primaryDark:   '#1A2F4A',
  primaryMid:    '#2A4365',
  primaryLight:  '#5A7090',
  primaryPastel: '#D4E9F0',
  primarySoft:   '#E8F4F8',

  bgGradientTop:    '#E8F4F8',
  bgGradientBottom: '#D4E9F0',
  boardBg:          '#E1EEF3',
  cellBg:           '#E6F2F6',
  cellBorder:       'transparent',
  exitGlow:         '#FF5757',

  white:     '#FFFFFF',
  offWhite:  '#F0F8FC',
  black:     '#000000',
  textDark:  '#2A4365',
  textMid:   '#5A7090',
  textLight: '#8BA8C0',
  textMuted: '#A0BDD0',

  overlay:      'rgba(42, 67, 101, 0.50)',
  overlayLight: 'rgba(255, 255, 255, 0.15)',

  snakeRed:     '#FF5757',
  snakeRedDark: '#CC2020',
};

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
};

export const Radius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  full: 9999,
};

export const Shadow = {
  // Ambient slate-blue shadows — no harsh black
  sm: Platform.select({
    ios: {
      shadowColor: '#2A4365',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
    },
    android: { elevation: 2 },
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#2A4365',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.10,
      shadowRadius: 12,
    },
    android: { elevation: 4 },
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#2A4365',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
    },
    android: { elevation: 8 },
  }),
  // Board-specific: dual-layer ambient shadow
  board: Platform.select({
    ios: {
      shadowColor: '#2A4365',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 32,
    },
    android: { elevation: 6 },
  }),
  // Coral glow for active snake (iOS only)
  coralGlow: Platform.select({
    ios: {
      shadowColor: '#FF5757',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.30,
      shadowRadius: 12,
    },
    android: { elevation: 6 },
  }),
  green: Platform.select({
    ios: {
      shadowColor: '#2A4365',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
    },
    android: { elevation: 6 },
  }),
};

export const Typography = {
  fontRegular:   'Nunito_400Regular',
  fontSemiBold:  'Nunito_600SemiBold',
  fontBold:      'Nunito_700Bold',
  fontExtraBold: 'Nunito_800ExtraBold',
  fontBlack:     'Nunito_900Black',

  xs:      11,
  sm:      13,
  md:      15,
  lg:      18,
  xl:      22,
  xxl:     28,
  xxxl:    36,
  display: 48,
};
