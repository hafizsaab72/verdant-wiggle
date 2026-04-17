import React, { useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, StatusBar, Dimensions,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types';
import { useGameStore } from '../store/gameStore';
import { getLevelRange } from '../data/levels';
import { difficultyLabel } from '../engine/levelGenerator';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';

const { width: W } = Dimensions.get('window');
const CARD_SIZE = (W - Spacing.xl * 2 - Spacing.md * 2) / 3;

type Props = { navigation: StackNavigationProp<RootStackParamList, 'LevelSelect'> };

// ─── Star row ─────────────────────────────────────────────────────────
const StarRow: React.FC<{ stars: number }> = ({ stars }) => (
  <View style={styles.starRow}>
    {[1, 2, 3].map(i => (
      <Text key={i} style={styles.starChar}>{i <= stars ? '⭐' : '☆'}</Text>
    ))}
  </View>
);

// ─── Level card ───────────────────────────────────────────────────────
const LevelCard: React.FC<{
  levelId:   number;
  stars:     number;
  completed: boolean;
  unlocked:  boolean;
  onPress:   () => void;
  index:     number;
}> = ({ levelId, stars, completed, unlocked, onPress, index }) => {
  const scale = useSharedValue(0.7);
  const op    = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(index * 30, withSpring(1, { damping: 14, stiffness: 200 }));
    op.value    = withDelay(index * 30, withTiming(1, { duration: 220 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: op.value,
  }));

  const cardBg = completed ? Colors.primary : unlocked ? Colors.boardBg : Colors.cellBg;
  const numColor = completed ? Colors.white : unlocked ? Colors.primaryDark : Colors.textMuted;

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        onPress={onPress} disabled={!unlocked} activeOpacity={0.8}
        style={[
          styles.card,
          {
            backgroundColor: cardBg,
            borderColor: completed ? Colors.primaryMid : unlocked ? Colors.primaryLight : Colors.cellBorder,
          },
          Shadow.sm,
        ]}
      >
        {!unlocked ? (
          <Text style={styles.lockEmoji}>🔒</Text>
        ) : (
          <>
            <Text style={[styles.levelNum, { color: numColor }]}>{levelId}</Text>
            {completed && <StarRow stars={stars} />}
            {!completed && <Text style={[styles.newLabel, { color: Colors.primaryDark }]}>NEW</Text>}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─── Section header ───────────────────────────────────────────────────
const SectionHeader: React.FC<{ title: string; emoji: string }> = ({ title, emoji }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionEmoji}>{emoji}</Text>
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

// ─── Sections config ──────────────────────────────────────────────────
interface SectionConfig { title: string; emoji: string; from: number; to: number }

const SECTIONS: SectionConfig[] = [
  { title: 'Beginner', emoji: '🌱', from:  1, to: 5  },
  { title: 'Easy',     emoji: '🌿', from:  6, to: 10 },
  { title: 'Medium',   emoji: '🌾', from: 11, to: 20 },
  { title: 'Hard',     emoji: '🔥', from: 21, to: 35 },
  { title: 'Expert',   emoji: '💎', from: 36, to: 50 },
  { title: 'Master',   emoji: '👑', from: 51, to: 70 },
];

// ─── LevelSelectScreen ────────────────────────────────────────────────
export const LevelSelectScreen: React.FC<Props> = ({ navigation }) => {
  const progress   = useGameStore(s => s.progress);
  const isUnlocked = useGameStore(s => s.isLevelUnlocked);

  const headerTy = useSharedValue(-20);
  const headerOp = useSharedValue(0);
  useEffect(() => {
    headerTy.value = withSpring(0, { damping: 14, stiffness: 180 });
    headerOp.value = withTiming(1, { duration: 400 });
  }, []);
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: headerTy.value }],
    opacity: headerOp.value,
  }));

  return (
    <LinearGradient colors={[Colors.bgGradientTop, Colors.bgGradientBottom]} style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Animated.View style={[styles.header, headerStyle]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select Level</Text>
        <View style={{ width: 40 }} />
      </Animated.View>

      <FlatList
        data={SECTIONS}
        keyExtractor={s => s.title}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: sec }) => {
          const levels = getLevelRange(sec.from, sec.to);
          // Only show sections up to and including the first locked one
          const firstUnlocked = levels.findIndex(l => isUnlocked(l.id));
          if (firstUnlocked === -1 && sec.from > 1) return null; // all locked, skip

          return (
            <View style={styles.section}>
              <SectionHeader title={sec.title} emoji={sec.emoji} />
              <View style={styles.grid}>
                {levels.map((level, i) => {
                  const prog = progress[level.id];
                  return (
                    <LevelCard
                      key={level.id}
                      levelId={level.id}
                      stars={prog?.stars ?? 0}
                      completed={prog?.completed ?? false}
                      unlocked={isUnlocked(level.id)}
                      onPress={() => navigation.navigate('Game', { levelId: level.id })}
                      index={i}
                    />
                  );
                })}
              </View>
            </View>
          );
        }}
      />
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container:    { flex: 1, paddingTop: 50 },
  header:       {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md,
  },
  backBtn:      {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  backText:     { color: Colors.white, fontSize: 22, fontFamily: Typography.fontBold },
  headerTitle:  {
    fontFamily: Typography.fontBlack, fontSize: Typography.xxl,
    color: Colors.white, letterSpacing: 0.5,
  },
  listContent:  { paddingHorizontal: Spacing.xl, paddingBottom: 40 },
  section:      { marginBottom: Spacing.xl },
  sectionHeader:{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md, gap: Spacing.sm },
  sectionEmoji: { fontSize: 24 },
  sectionTitle: {
    fontFamily: Typography.fontExtraBold, fontSize: Typography.xl,
    color: Colors.white, letterSpacing: 0.5,
  },
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  card:         {
    width: CARD_SIZE, height: CARD_SIZE,
    borderRadius: Radius.lg, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  levelNum:     { fontFamily: Typography.fontBlack, fontSize: Typography.xxl },
  lockEmoji:    { fontSize: 22 },
  newLabel:     { fontFamily: Typography.fontBold, fontSize: Typography.xs, letterSpacing: 1, marginTop: 2 },
  starRow:      { flexDirection: 'row', marginTop: 2, gap: 1 },
  starChar:     { fontSize: 10, lineHeight: 14 },
});
