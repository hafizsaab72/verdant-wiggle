import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  withTiming,
  withSequence,
  withRepeat,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types';
import { Button } from '../components/Button';
import { Colors, Typography, Spacing, Radius, Shadow, SNAKE_PALETTE } from '../theme';
import { TOTAL_LEVELS } from '../data/levels';

const { width: W, height: H } = Dimensions.get('window');

type Props = {
  navigation: StackNavigationProp<RootStackParamList, 'LevelComplete'>;
  route: RouteProp<RootStackParamList, 'LevelComplete'>;
};

// ─── Confetti particle ───────────────────────────────────────────────
const CONFETTI_COLORS = [
  Colors.snakeRed, Colors.snakeBlue, Colors.snakeOrange,
  Colors.snakePurple, Colors.snakeCyan, Colors.snakePink,
  Colors.exitGlow, Colors.snakeYellow,
];

interface ParticleProps {
  x: number;
  color: string;
  delay: number;
  size: number;
  vx: number;
}

const Particle: React.FC<ParticleProps> = ({ x, color, delay, size, vx }) => {
  const ty      = useSharedValue(-30);
  const tx      = useSharedValue(0);
  const rotate  = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 200 }));
    ty.value = withDelay(
      delay,
      withTiming(H * 0.85, { duration: 1800, easing: Easing.in(Easing.quad) })
    );
    tx.value = withDelay(delay, withTiming(vx * 120, { duration: 1800 }));
    rotate.value = withDelay(
      delay,
      withTiming(720 * (Math.random() > 0.5 ? 1 : -1), { duration: 1800 })
    );
    // fade out near the bottom
    setTimeout(() => {
      opacity.value = withTiming(0, { duration: 600 });
    }, delay + 1200);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: ty.value },
      { translateX: tx.value },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        style,
        {
          position: 'absolute',
          top: 0,
          left: x,
          width: size,
          height: size,
          borderRadius: Math.random() > 0.5 ? size / 2 : 2,
          backgroundColor: color,
        },
      ]}
    />
  );
};

const Confetti: React.FC = () => {
  const particles = useRef(
    Array.from({ length: 40 }, (_, i) => ({
      id: i,
      x: Math.random() * W,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: Math.random() * 400,
      size: 6 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 2,
    }))
  ).current;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p) => (
        <Particle key={p.id} {...p} />
      ))}
    </View>
  );
};

// ─── Animated star ───────────────────────────────────────────────────
const AnimatedStar: React.FC<{ filled: boolean; delay: number; large?: boolean }> = ({
  filled,
  delay,
  large = false,
}) => {
  const scale  = useSharedValue(0);
  const rotate = useSharedValue(-25);

  useEffect(() => {
    // Both filled and unfilled stars rotate to 0 (fixes the stuck-at-25° bug)
    rotate.value = withDelay(delay, withSpring(0, { damping: 12, stiffness: 200 }));
    scale.value  = withDelay(
      delay,
      filled
        ? withSpring(1,   { damping: 10, stiffness: 200 })
        : withTiming(0.85, { duration: 300 })
    );
  }, [filled]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
    opacity: filled ? 1 : 0.28,
  }));

  const size = large ? 52 : 40;

  // ★ with explicit gold color — renders consistently on all platforms
  return (
    <Animated.Text style={[{ fontSize: size, lineHeight: size + 8, color: Colors.starGold }, style]}>
      ★
    </Animated.Text>
  );
};

// ─── Level Complete screen ────────────────────────────────────────────
export const LevelCompleteScreen: React.FC<Props> = ({ route, navigation }) => {
  const { levelId, moves, stars } = route.params;
  const hasNextLevel = levelId < TOTAL_LEVELS;

  // Haptic on mount
  useEffect(() => {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  // Card animation
  const cardScale = useSharedValue(0.6);
  const cardOp    = useSharedValue(0);
  const snakeAnim = useSharedValue(0);

  useEffect(() => {
    cardScale.value = withSpring(1, { damping: 14, stiffness: 200 });
    cardOp.value    = withTiming(1, { duration: 350 });
    snakeAnim.value = withDelay(
      300,
      withRepeat(
        withSequence(
          withTiming(-12, { duration: 500, easing: Easing.inOut(Easing.sin) }),
          withTiming( 12, { duration: 500, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, []);

  const cardStyle  = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
    opacity: cardOp.value,
  }));
  const snakeStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${snakeAnim.value}deg` }],
  }));

  const getMessage = () => {
    if (stars === 3) return '🎉 Perfect!';
    if (stars === 2) return '🎊 Great job!';
    return '👏 Level cleared!';
  };

  return (
    <LinearGradient
      colors={[Colors.bgGradientTop, Colors.bgGradientBottom]}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" />
      <Confetti />

      {/* Main card */}
      <Animated.View style={[styles.card, cardStyle, Shadow.lg]}>
        {/* Snake */}
        <Animated.Text style={[styles.snakeEmoji, snakeStyle]}>🐍</Animated.Text>

        {/* Message */}
        <Text style={styles.message}>{getMessage()}</Text>
        <Text style={styles.levelLabel}>Level {levelId} Complete</Text>

        {/* Stars */}
        <View style={styles.starsRow}>
          {[1, 2, 3].map((i) => (
            <AnimatedStar
              key={i}
              filled={i <= stars}
              delay={300 + i * 180}
              large
            />
          ))}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{moves}</Text>
            <Text style={styles.statKey}>Moves</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stars}/3</Text>
            <Text style={styles.statKey}>Stars</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.btnRow}>
          <Button
            label="↺ Retry"
            onPress={() =>
              navigation.replace('Game', { levelId })
            }
            variant="secondary"
            size="md"
            style={styles.btn}
          />
          {hasNextLevel ? (
            <Button
              label="Next →"
              onPress={() =>
                navigation.replace('Game', { levelId: levelId + 1 })
              }
              variant="primary"
              size="md"
              style={styles.btn}
            />
          ) : (
            <Button
              label="🏠 Home"
              onPress={() => navigation.popToTop()}
              variant="primary"
              size="md"
              style={styles.btn}
            />
          )}
        </View>

        {/* Level select link */}
        <Button
          label="All Levels"
          onPress={() => {
            navigation.popToTop();
            navigation.navigate('LevelSelect');
          }}
          variant="ghost"
          size="sm"
          style={{ marginTop: Spacing.sm }}
        />
      </Animated.View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  snakeEmoji: {
    fontSize: 72,
    marginBottom: Spacing.sm,
  },
  message: {
    fontFamily: Typography.fontBlack,
    fontSize: Typography.xxxl,
    color: Colors.primaryDark,
    textAlign: 'center',
    marginBottom: 4,
  },
  levelLabel: {
    fontFamily: Typography.fontSemiBold,
    fontSize: Typography.md,
    color: Colors.textMid,
    marginBottom: Spacing.lg,
    letterSpacing: 0.5,
  },
  starsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.lg,
    gap: Spacing.xl,
    alignItems: 'center',
  },
  statBox: { alignItems: 'center' },
  statVal: {
    fontFamily: Typography.fontBlack,
    fontSize: Typography.xxl,
    color: Colors.primaryDark,
  },
  statKey: {
    fontFamily: Typography.fontRegular,
    fontSize: Typography.xs,
    color: Colors.textMid,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.primaryPastel,
  },
  btnRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
    justifyContent: 'center',
  },
  btn: {
    flex: 1,
  },
});
