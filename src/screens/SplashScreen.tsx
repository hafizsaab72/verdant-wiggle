import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  withRepeat,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types';
import { useGameStore } from '../store/gameStore';
import { Colors, Typography, Shadow } from '../theme';

const { width: W, height: H } = Dimensions.get('window');

type Props = { navigation: StackNavigationProp<RootStackParamList, 'Splash'> };

// ─── Floating snake emoji for background decoration ──────────────────
const FloatingSnake: React.FC<{
  x: number; y: number; delay: number; emoji: string; size: number;
}> = ({ x, y, delay, emoji, size }) => {
  const translateY = useSharedValue(0);
  const rotate    = useSharedValue(0);
  const opacity   = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(0.18, { duration: 800 }));
    translateY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-18, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          withTiming(  0, { duration: 2200, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
    rotate.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-10, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
          withTiming( 10, { duration: 1800, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.Text style={[{ position: 'absolute', left: x, top: y, fontSize: size }, style]}>
      {emoji}
    </Animated.Text>
  );
};

// ─── Main splash ─────────────────────────────────────────────────────
export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const loadFromStorage = useGameStore((s) => s.loadFromStorage);

  // Animation values
  const logoScale   = useSharedValue(0.3);
  const logoOpacity = useSharedValue(0);
  const titleTx     = useSharedValue(40);
  const titleOp     = useSharedValue(0);
  const subtitleOp  = useSharedValue(0);
  const dotScale    = useSharedValue(1);

  const goHome = () => navigation.replace('Home');

  useEffect(() => {
    // Load persisted data
    loadFromStorage();

    // Animate logo
    logoScale.value   = withDelay(200, withSpring(1, { damping: 12, stiffness: 200 }));
    logoOpacity.value = withDelay(200, withTiming(1, { duration: 500 }));

    // Animate title
    titleTx.value = withDelay(500, withSpring(0,  { damping: 18, stiffness: 200 }));
    titleOp.value = withDelay(500, withTiming(1,  { duration: 400 }));

    // Subtitle
    subtitleOp.value = withDelay(900, withTiming(1, { duration: 400 }));

    // Loading dots pulse
    dotScale.value = withDelay(
      1000,
      withRepeat(
        withSequence(
          withTiming(1.4, { duration: 400 }),
          withTiming(1.0, { duration: 400 })
        ),
        -1,
        false
      )
    );

    // Navigate after delay
    const timer = setTimeout(() => runOnJS(goHome)(), 2600);
    return () => clearTimeout(timer);
  }, []);

  const logoStyle     = useAnimatedStyle(() => ({ transform: [{ scale: logoScale.value }], opacity: logoOpacity.value }));
  const titleStyle    = useAnimatedStyle(() => ({ transform: [{ translateY: titleTx.value }], opacity: titleOp.value }));
  const subtitleStyle = useAnimatedStyle(() => ({ opacity: subtitleOp.value }));
  const dotStyle      = useAnimatedStyle(() => ({ transform: [{ scale: dotScale.value }] }));

  return (
    <LinearGradient
      colors={[Colors.bgGradientTop, Colors.bgGradientBottom]}
      style={styles.container}
    >
      {/* Background decoration */}
      <FloatingSnake x={W * 0.05} y={H * 0.12} delay={300}  emoji="🐍" size={52} />
      <FloatingSnake x={W * 0.72} y={H * 0.08} delay={500}  emoji="🌿" size={44} />
      <FloatingSnake x={W * 0.60} y={H * 0.75} delay={700}  emoji="🐍" size={36} />
      <FloatingSnake x={W * 0.08} y={H * 0.68} delay={900}  emoji="🌱" size={40} />
      <FloatingSnake x={W * 0.80} y={H * 0.55} delay={600}  emoji="✨" size={30} />
      <FloatingSnake x={W * 0.25} y={H * 0.85} delay={400}  emoji="🌿" size={38} />

      {/* Logo */}
      <Animated.View style={[styles.logoWrap, logoStyle, Shadow.lg]}>
        <Text style={styles.logoEmoji}>🐍</Text>
      </Animated.View>

      {/* Title */}
      <Animated.Text style={[styles.title, titleStyle]}>
        Verdant Wiggle
      </Animated.Text>

      {/* Subtitle */}
      <Animated.Text style={[styles.subtitle, subtitleStyle]}>
        Snake Puzzle
      </Animated.Text>

      {/* Loading indicator */}
      <Animated.View style={[styles.dotRow, dotStyle]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.dot} />
        ))}
      </Animated.View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: 120,
    height: 120,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  logoEmoji: {
    fontSize: 72,
  },
  title: {
    fontFamily: Typography.fontBlack,
    fontSize: Typography.display,
    color: Colors.white,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontFamily: Typography.fontSemiBold,
    fontSize: Typography.xl,
    color: Colors.primaryPastel,
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginTop: 8,
    marginBottom: 48,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 10,
    position: 'absolute',
    bottom: 60,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primaryPastel,
    opacity: 0.7,
  },
});
