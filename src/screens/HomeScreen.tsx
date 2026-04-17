import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types';
import { useGameStore } from '../store/gameStore';
import { Button } from '../components/Button';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { TOTAL_LEVELS } from '../data/levels';

const { width: W, height: H } = Dimensions.get('window');

type Props = { navigation: StackNavigationProp<RootStackParamList, 'Home'> };

// ─── Animated snake banner ───────────────────────────────────────────
const SnakeBanner: React.FC = () => {
  const wiggle = useSharedValue(0);
  const scale  = useSharedValue(0.7);

  useEffect(() => {
    scale.value  = withSpring(1, { damping: 10, stiffness: 120 });
    wiggle.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 600, easing: Easing.inOut(Easing.sin) }),
        withTiming( 8, { duration: 600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${wiggle.value}deg` },
    ],
  }));

  return (
    <Animated.Text style={[styles.bannerEmoji, style]}>🐍</Animated.Text>
  );
};

// ─── Progress ring ───────────────────────────────────────────────────
const ProgressBar: React.FC<{ completed: number; total: number }> = ({
  completed,
  total,
}) => {
  const pct = total > 0 ? completed / total : 0;
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withDelay(400, withTiming(pct, { duration: 1000 }));
  }, [pct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${width.value * 100}%` as any,
  }));

  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressBg}>
        <Animated.View style={[styles.progressFill, fillStyle]} />
      </View>
      <Text style={styles.progressLabel}>
        {completed} / {total} levels
      </Text>
    </View>
  );
};

// ─── Menu card ───────────────────────────────────────────────────────
const MenuCard: React.FC<{
  emoji: string;
  label: string;
  onPress: () => void;
  delay?: number;
  color?: string;
}> = ({ emoji, label, onPress, delay = 0, color = Colors.white }) => {
  const tx = useSharedValue(60);
  const op = useSharedValue(0);

  useEffect(() => {
    tx.value = withDelay(delay, withSpring(0, { damping: 14, stiffness: 160 }));
    op.value = withDelay(delay, withTiming(1, { duration: 300 }));
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
    opacity: op.value,
  }));

  return (
    <Animated.View style={style}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        style={[styles.menuCard, { borderColor: color + '44' }]}
      >
        <Text style={styles.menuEmoji}>{emoji}</Text>
        <Text style={[styles.menuLabel, { color }]}>{label}</Text>
        <Text style={[styles.menuChevron, { color }]}>›</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─── Home screen ─────────────────────────────────────────────────────
export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const progress = useGameStore((s) => s.progress);
  const completed = Object.values(progress).filter((p) => p.completed).length;
  const totalStars = Object.values(progress).reduce((sum, p) => sum + p.stars, 0);

  const titleOp = useSharedValue(0);
  const titleTy = useSharedValue(-30);

  useEffect(() => {
    titleOp.value = withTiming(1, { duration: 500 });
    titleTy.value = withSpring(0, { damping: 14, stiffness: 160 });
  }, []);

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOp.value,
    transform: [{ translateY: titleTy.value }],
  }));

  const completedIds = Object.entries(progress)
    .filter(([, v]) => v.completed)
    .map(([id]) => parseInt(id, 10));
  const maxCompleted = completedIds.length > 0 ? Math.max(...completedIds) : 0;
  const continueLevel = Math.min(maxCompleted + 1, TOTAL_LEVELS);

  return (
    <LinearGradient
      colors={[Colors.bgGradientTop, Colors.bgGradientBottom, '#1A237E']}
      locations={[0, 0.55, 1]}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" />

      {/* Top hero */}
      <View style={styles.hero}>
        <SnakeBanner />
        <Animated.View style={titleStyle}>
          <Text style={styles.title}>Verdant Wiggle</Text>
          <Text style={styles.subtitle}>Snake Puzzle</Text>
        </Animated.View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>{completed}</Text>
            <Text style={styles.statKey}>Solved</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>⭐ {totalStars}</Text>
            <Text style={styles.statKey}>Stars</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>{TOTAL_LEVELS}</Text>
            <Text style={styles.statKey}>Levels</Text>
          </View>
        </View>

        <ProgressBar completed={completed} total={TOTAL_LEVELS} />
      </View>

      {/* Main play button */}
      <View style={styles.playWrap}>
        <Button
          label={completed === 0 ? '  Play  ' : '  Continue  '}
          onPress={() => navigation.navigate('Game', { levelId: continueLevel })}
          size="lg"
          fullWidth
          style={styles.playBtn}
        />
      </View>

      {/* Menu cards */}
      <View style={styles.menu}>
        <MenuCard
          emoji="🗺️"
          label="Level Select"
          onPress={() => navigation.navigate('LevelSelect')}
          delay={200}
          color={Colors.primaryPastel}
        />
        <MenuCard
          emoji="⚙️"
          label="Settings"
          onPress={() => navigation.navigate('Settings')}
          delay={300}
          color={Colors.primaryPastel}
        />
      </View>

      {/* Footer */}
      <Text style={styles.footer}>Paxie Games · Verdant Wiggle</Text>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: Spacing.xl,
  },
  hero: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  bannerEmoji: {
    fontSize: 80,
    marginBottom: 8,
  },
  title: {
    fontFamily: Typography.fontBlack,
    fontSize: Typography.xxxl,
    color: Colors.white,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: Typography.fontSemiBold,
    fontSize: Typography.md,
    color: Colors.primaryPastel,
    textAlign: 'center',
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginBottom: Spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginVertical: Spacing.md,
  },
  statChip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    minWidth: 72,
  },
  statVal: {
    fontFamily: Typography.fontExtraBold,
    fontSize: Typography.xl,
    color: Colors.white,
  },
  statKey: {
    fontFamily: Typography.fontRegular,
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressWrap: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  progressBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.exitGlow,
  },
  progressLabel: {
    fontFamily: Typography.fontRegular,
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
  },
  playWrap: {
    marginBottom: Spacing.xl,
  },
  playBtn: {
    borderRadius: Radius.xl,
  },
  menu: {
    gap: Spacing.md,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
  },
  menuEmoji: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  menuLabel: {
    fontFamily: Typography.fontBold,
    fontSize: Typography.lg,
    flex: 1,
  },
  menuChevron: {
    fontFamily: Typography.fontBold,
    fontSize: 24,
    opacity: 0.6,
  },
  footer: {
    fontFamily: Typography.fontRegular,
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 'auto',
    paddingBottom: 24,
    letterSpacing: 0.5,
  },
});
