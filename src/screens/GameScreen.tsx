/**
 * GameScreen — Clean Minimalist Tactile redesign
 *
 * Changes from v4:
 *  • Flat #E8F4F8 background instead of blue gradient
 *  • Dark status bar text (light background)
 *  • Bottom tip → floating glass pill ("N/M escaped" with coral dot)
 *  • Hint bar → glass pill, textSecondary color
 *  • Failure / Settings modals → match new palette
 *  • cellSizeRef accounts for the board's 16 px inner padding
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, StatusBar,
  Platform, Modal, TouchableOpacity,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withDelay, withTiming, withSequence,
  makeMutable, Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import { RootStackParamList, GameSnake } from '../types';
import { SoundService } from '../services/soundService';
import { getLevelById } from '../data/levels';
import { BOARD_SIZE, GRID_PADDING } from '../components/GameBoard';
import { computeSlideFrames, cloneSnakes, calculateStars, deltaForDirection } from '../engine/gameLogic';
import { useGameStore } from '../store/gameStore';
import { GameBoard, SnakeSlideMap } from '../components/GameBoard';
import { HUD } from '../components/HUD';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { TOTAL_LEVELS } from '../data/levels';

const SLIDE_STEP_MS = 105;
const MAX_HEARTS    = 3;

type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'Game'>;
  route:      RouteProp<RootStackParamList, 'Game'>;
};

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

// ─── Glass pill status bar (escaped count) ────────────────────────────────────
const StatusPill: React.FC<{ escaped: number; total: number }> = ({ escaped, total }) => (
  <View style={styles.statusPill}>
    <View style={styles.statusDot} />
    <Text style={styles.statusText}>{escaped}/{total} escaped</Text>
  </View>
);

// ─── Hint bar — glass pill ────────────────────────────────────────────────────
const Hint: React.FC<{ text: string; visible: boolean }> = ({ text, visible }) => {
  const op = useSharedValue(0);
  useEffect(() => {
    op.value = visible
      ? withTiming(1, { duration: 200 })
      : withTiming(0, { duration: 280 });
  }, [visible]);
  const style = useAnimatedStyle(() => ({ opacity: op.value }));
  return (
    <Animated.View style={[styles.hintBar, style]}>
      <Text style={styles.hintText}>{text}</Text>
    </Animated.View>
  );
};

// ─── Coral flash overlay (replaces red flash) ─────────────────────────────────
const RedFlash: React.FC<{ signal: number }> = ({ signal }) => {
  const op   = useSharedValue(0);
  const prev = useRef(0);
  useEffect(() => {
    if (signal !== prev.current) {
      prev.current = signal;
      op.value = withSequence(
        withTiming(0.35, { duration: 80 }),
        withTiming(0,    { duration: 320 }),
      );
    }
  }, [signal]);
  const style = useAnimatedStyle(() => ({ opacity: op.value }));
  return <Animated.View pointerEvents="none" style={[styles.redFlash, style]} />;
};

// ─── Failure overlay ──────────────────────────────────────────────────────────
const FailureScreen: React.FC<{
  visible: boolean; onRestart: () => void; onBack: () => void;
}> = ({ visible, onRestart, onBack }) => (
  <Modal visible={visible} transparent animationType="fade">
    <View style={styles.failureBackdrop}>
      <View style={styles.failureCard}>
        <Text style={styles.failureEmoji}>💀</Text>
        <Text style={styles.failureTitle}>You Failed!</Text>
        <Text style={styles.failureSubtitle}>No more hearts left.</Text>
        <TouchableOpacity onPress={onRestart} style={[styles.failureBtn, styles.failureBtnPrimary]}>
          <Text style={[styles.failureBtnText, { color: '#fff' }]}>↺  Try Again</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onBack} style={styles.failureBtn}>
          <Text style={styles.failureBtnText}>← Back to Levels</Text>
        </TouchableOpacity>
      </View>
    </View>
  </Modal>
);

// ─── GameScreen ───────────────────────────────────────────────────────────────
export const GameScreen: React.FC<Props> = ({ route, navigation }) => {
  const { levelId } = route.params;
  const level = getLevelById(levelId);

  const recordLevelComplete = useGameStore(s => s.recordLevelComplete);
  const settings            = useGameStore(s => s.settings);
  const walls               = level?.walls ?? [];
  const inactiveCells       = level?.inactiveCells ?? [];
  const effectiveWalls      = [...walls, ...inactiveCells];

  // Per-snake slide offsets — created upfront via makeMutable
  const [slideOffsets] = useState<SnakeSlideMap>(() => {
    const map: SnakeSlideMap = {};
    if (level) {
      for (const s of level.snakes) {
        map[s.id] = { x: makeMutable(0), y: makeMutable(0) };
      }
    }
    return map;
  });

  // cellSize accounts for the 16 px inner board padding on each side
  const cellSizeRef = useRef(
    (BOARD_SIZE - GRID_PADDING * 2) / (level?.gridSize ?? 6)
  );
  useEffect(() => {
    if (level) {
      cellSizeRef.current = (BOARD_SIZE - GRID_PADDING * 2) / level.gridSize;
    }
  }, [level]);

  // ── State ──────────────────────────────────────────────────────────────
  const [snakes,        setSnakes]        = useState<GameSnake[]>(() =>
    level ? cloneSnakes(level.snakes as GameSnake[]) : []
  );
  const [hearts,        setHearts]        = useState(MAX_HEARTS);
  const [taps,          setTaps]          = useState(0);
  const [isAnimating,   setIsAnimating]   = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [dizzyId,       setDizzyId]       = useState<string | null>(null);
  const [shakeSignal,   setShakeSignal]   = useState(0);
  const [redFlashSig,   setRedFlashSig]   = useState(0);
  const [hintText,      setHintText]      = useState('');
  const [hintVisible,   setHintVisible]   = useState(false);
  const [showSettings,  setShowSettings]  = useState(false);
  const [showFailure,   setShowFailure]   = useState(false);

  // Board entrance animation
  const boardTy = useSharedValue(40);
  const boardOp = useSharedValue(0);
  useEffect(() => {
    boardTy.value = withDelay(80, withSpring(0, { damping: 16, stiffness: 180 }));
    boardOp.value = withDelay(80, withTiming(1, { duration: 350 }));
  }, []);
  const boardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: boardTy.value }],
    opacity:   boardOp.value,
  }));

  // Auto-hide hint
  useEffect(() => {
    if (!hintVisible) return;
    const t = setTimeout(() => setHintVisible(false), 2400);
    return () => clearTimeout(t);
  }, [hintVisible, hintText]);

  const haptic = useCallback((type: 'light' | 'medium' | 'success') => {
    if (!settings.hapticsEnabled) return;
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
    if (type === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (type === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [settings.hapticsEnabled]);

  // ── Restart ────────────────────────────────────────────────────────────
  const handleRestart = useCallback(() => {
    if (!level) return;
    setSnakes(cloneSnakes(level.snakes as GameSnake[]));
    setHearts(MAX_HEARTS);
    setTaps(0);
    setIsAnimating(false);
    setHighlightedId(null);
    setDizzyId(null);
    setShowFailure(false);
    for (const off of Object.values(slideOffsets)) {
      off.x.value = 0;
      off.y.value = 0;
    }
    SoundService.play('click');
    boardTy.value = 28;
    boardOp.value = 0;
    boardTy.value = withSpring(0, { damping: 14, stiffness: 260 });
    boardOp.value = withTiming(1, { duration: 220 });
  }, [level, slideOffsets, boardTy, boardOp]);

  // ── Collision bump animation ───────────────────────────────────────────
  const playCollisionBump = useCallback(async (snakeId: string, headDir: GameSnake['headDir']) => {
    const off = slideOffsets[snakeId];
    if (!off) return;
    const d     = deltaForDirection(headDir);
    const cs    = cellSizeRef.current;
    const nudge = cs * 0.32;

    off.x.value = withTiming(d.col * nudge, { duration: 110 });
    off.y.value = withTiming(d.row * nudge, { duration: 110 });
    await sleep(120);

    off.x.value = withTiming(-d.col * nudge * 0.25, { duration: 90 });
    off.y.value = withTiming(-d.row * nudge * 0.25, { duration: 90 });
    await sleep(100);

    off.x.value = withTiming(0, { duration: 80 });
    off.y.value = withTiming(0, { duration: 80 });
    await sleep(90);
  }, [slideOffsets]);

  // ── Tap handler ───────────────────────────────────────────────────────
  const handleTapSnake = useCallback(async (snakeId: string) => {
    if (isAnimating) return;
    const currentSnakes = snakes;
    const snake = currentSnakes.find(s => s.id === snakeId);
    if (!snake || !level) return;

    setHighlightedId(snakeId);
    setDizzyId(null);

    const frames = computeSlideFrames(snake, currentSnakes, level.gridSize, effectiveWalls);

    // ── BLOCKED ─────────────────────────────────────────────────────────
    if (!frames || frames.length === 0) {
      setIsAnimating(true);
      haptic('medium');
      SoundService.play('bump');

      setRedFlashSig(v => v + 1);
      setShakeSignal(v => v + 1);

      await playCollisionBump(snakeId, snake.headDir);

      setDizzyId(snakeId);
      setTimeout(() => setDizzyId(null), 1800);

      const newHearts = hearts - 1;
      setHearts(newHearts);

      SoundService.play('hurt');
      if (newHearts <= 0) {
        setHintText('💀 No hearts left!');
        setHintVisible(true);
        await sleep(700);
        setShowFailure(true);
      } else {
        setHintText(`😵 Blocked! ${newHearts} heart${newHearts === 1 ? '' : 's'} left`);
        setHintVisible(true);
      }

      setHighlightedId(null);
      setIsAnimating(false);
      return;
    }

    // ── SLIDE ANIMATION ──────────────────────────────────────────────────
    setIsAnimating(true);
    setTaps(t => t + 1);
    haptic('light');
    SoundService.play('slide');

    const d   = deltaForDirection(snake.headDir);
    const cs  = cellSizeRef.current;
    const off = slideOffsets[snakeId];

    let current = [...currentSnakes];

    for (const frameSegs of frames) {
      current = current.map(s =>
        s.id === snakeId ? { ...s, segments: frameSegs } : s
      );
      setSnakes([...current]);

      if (off) {
        off.x.value = -d.col * cs;
        off.y.value = -d.row * cs;
        off.x.value = withTiming(0, { duration: SLIDE_STEP_MS, easing: Easing.out(Easing.cubic) });
        off.y.value = withTiming(0, { duration: SLIDE_STEP_MS, easing: Easing.out(Easing.cubic) });
      }

      await sleep(SLIDE_STEP_MS);
    }

    if (off) { off.x.value = 0; off.y.value = 0; }

    const remaining = current.filter(s => s.id !== snakeId);
    setSnakes(remaining);
    setHighlightedId(null);
    setIsAnimating(false);
    haptic('light');
    SoundService.play('pop');

    // ── WIN ───────────────────────────────────────────────────────────────
    if (remaining.length === 0) {
      haptic('success');
      SoundService.play('win');
      const finalTaps = taps + 1;
      const stars = calculateStars(finalTaps, level.snakes.length);
      recordLevelComplete(levelId, finalTaps, stars);
      setTimeout(() => {
        navigation.replace('LevelComplete', { levelId, moves: finalTaps, stars });
      }, 300);
    }
  }, [isAnimating, snakes, level, walls, hearts, taps, levelId,
      haptic, handleRestart, slideOffsets, playCollisionBump]);

  if (!level) {
    return (
      <View style={styles.errorWrap}>
        <Text style={styles.errorText}>Level not found</Text>
      </View>
    );
  }

  const escaped   = level.snakes.length - snakes.length;
  const total     = level.snakes.length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <HUD
        levelId={levelId}
        hearts={hearts}
        onRestart={handleRestart}
        onSettings={() => setShowSettings(true)}
      />

      {/* Board area */}
      <View style={styles.boardArea}>
        <Animated.View style={boardStyle}>
          <GameBoard
            gridSize={level.gridSize}
            snakes={snakes}
            walls={walls}
            inactiveCells={inactiveCells}
            highlightedId={highlightedId}
            dizzyId={dizzyId}
            onTapSnake={handleTapSnake}
            shakeSignal={shakeSignal}
            slideOffsets={slideOffsets}
          />
        </Animated.View>

        {/* Floating glass pill status — 16 px above board bottom */}
        <StatusPill escaped={escaped} total={total} />
      </View>

      {/* Coral flash overlay */}
      <RedFlash signal={redFlashSig} />

      <Hint text={hintText} visible={hintVisible} />

      <FailureScreen
        visible={showFailure}
        onRestart={handleRestart}
        onBack={() => { setShowFailure(false); navigation.goBack(); }}
      />

      {/* Settings modal */}
      <Modal
        visible={showSettings}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSettings(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowSettings(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Settings</Text>
            <TouchableOpacity
              onPress={() => { setShowSettings(false); navigation.goBack(); }}
              style={styles.modalBtn}
            >
              <Text style={styles.modalBtnText}>← Back to Menu</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setShowSettings(false); handleRestart(); }}
              style={styles.modalBtn}
            >
              <Text style={styles.modalBtnText}>↺  Restart Level</Text>
            </TouchableOpacity>
            {levelId < TOTAL_LEVELS && (
              <TouchableOpacity
                onPress={() => {
                  setShowSettings(false);
                  navigation.replace('Game', { levelId: levelId + 1 });
                }}
                style={styles.modalBtn}
              >
                <Text style={styles.modalBtnText}>Skip →</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => setShowSettings(false)}
              style={[styles.modalBtn, styles.modalBtnPrimary]}
            >
              <Text style={[styles.modalBtnText, { color: '#fff' }]}>Resume</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // ── Screen ──────────────────────────────────────────────────────────────
  container: {
    flex:            1,
    backgroundColor: Colors.bgPrimary,
    paddingTop:      Platform.OS === 'ios' ? 50 : 32,
  },
  boardArea: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    gap:            Spacing.md,
  },
  errorWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.bgPrimary,
  },
  errorText: {
    fontFamily: Typography.fontBold,
    fontSize:   Typography.xl,
    color:      Colors.error,
  },

  // ── Status pill ─────────────────────────────────────────────────────────
  statusPill: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               8,
    height:            32,
    borderRadius:      16,
    paddingHorizontal: Spacing.md,
    backgroundColor:   Colors.glassBg,
    borderWidth:       1,
    borderColor:       Colors.glassBorder,
    // Subtle shadow
    shadowColor:       '#2A4365',
    shadowOffset:      { width: 0, height: 2 },
    shadowOpacity:     0.06,
    shadowRadius:      6,
    elevation:         2,
  },
  statusDot: {
    width:           8,
    height:          8,
    borderRadius:    4,
    backgroundColor: Colors.accentPrimary,
  },
  statusText: {
    fontFamily: Typography.fontSemiBold,
    fontSize:   12,
    color:      Colors.textSecondary,
  },

  // ── Hint bar ────────────────────────────────────────────────────────────
  hintBar: {
    position:          'absolute',
    bottom:            54,
    alignSelf:         'center',
    height:            36,
    borderRadius:      18,
    paddingHorizontal: Spacing.lg,
    justifyContent:    'center',
    backgroundColor:   Colors.glassBg,
    borderWidth:       1,
    borderColor:       Colors.glassBorder,
    shadowColor:       '#2A4365',
    shadowOffset:      { width: 0, height: 2 },
    shadowOpacity:     0.08,
    shadowRadius:      8,
    elevation:         3,
  },
  hintText: {
    fontFamily: Typography.fontSemiBold,
    fontSize:   Typography.sm,
    color:      Colors.textSecondary,
    textAlign:  'center',
  },

  // ── Coral flash ─────────────────────────────────────────────────────────
  redFlash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.accentPrimary,
    pointerEvents:   'none',
  },

  // ── Failure modal ───────────────────────────────────────────────────────
  failureBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    alignItems:      'center',
    justifyContent:  'center',
    padding:         Spacing.xl,
  },
  failureCard: {
    backgroundColor: Colors.bgPrimary,
    borderRadius:    Radius.xl,
    padding:         Spacing.xl,
    width:           '100%',
    maxWidth:        320,
    alignItems:      'center',
    gap:             Spacing.sm,
    borderWidth:     1,
    borderColor:     Colors.glassBorder,
    shadowColor:     '#2A4365',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:   0.12,
    shadowRadius:    24,
    elevation:       8,
  },
  failureEmoji:    { fontSize: 52, marginBottom: 4 },
  failureTitle:    {
    fontFamily: Typography.fontBlack,
    fontSize:   Typography.xxxl,
    color:      Colors.accentPrimary,
  },
  failureSubtitle: {
    fontFamily:   Typography.fontRegular,
    fontSize:     Typography.md,
    color:        Colors.textSecondary,
    marginBottom: 8,
  },
  failureBtn: {
    width:           '100%',
    paddingVertical: 14,
    paddingHorizontal: Spacing.lg,
    borderRadius:    Radius.lg,
    backgroundColor: Colors.bgSecondary,
    alignItems:      'center',
  },
  failureBtnPrimary: { backgroundColor: Colors.accentPrimary },
  failureBtnText: {
    fontFamily: Typography.fontBold,
    fontSize:   Typography.md,
    color:      Colors.textPrimary,
  },

  // ── Settings modal ──────────────────────────────────────────────────────
  modalBackdrop: {
    flex:            1,
    backgroundColor: Colors.overlay,
    alignItems:      'center',
    justifyContent:  'center',
    padding:         Spacing.xl,
  },
  modalCard: {
    backgroundColor: Colors.bgPrimary,
    borderRadius:    Radius.xl,
    padding:         Spacing.xl,
    width:           '100%',
    maxWidth:        320,
    gap:             Spacing.sm,
    borderWidth:     1,
    borderColor:     Colors.glassBorder,
    shadowColor:     '#2A4365',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:   0.12,
    shadowRadius:    24,
    elevation:       8,
  },
  modalTitle: {
    fontFamily:   Typography.fontBlack,
    fontSize:     Typography.xl,
    color:        Colors.textPrimary,
    textAlign:    'center',
    marginBottom: Spacing.sm,
  },
  modalBtn: {
    paddingVertical:   14,
    paddingHorizontal: Spacing.lg,
    borderRadius:      Radius.lg,
    backgroundColor:   Colors.bgSecondary,
    alignItems:        'center',
  },
  modalBtnPrimary: { backgroundColor: Colors.accentPrimary, marginTop: Spacing.xs },
  modalBtnText: {
    fontFamily: Typography.fontBold,
    fontSize:   Typography.md,
    color:      Colors.textPrimary,
  },
});
