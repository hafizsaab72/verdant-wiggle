import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Radius, Shadow, Typography } from '../theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  style,
  textStyle,
  fullWidth = false,
}) => {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.93, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 12, stiffness: 300 });
  };

  const sizeStyles = {
    sm: { paddingVertical: 8,  paddingHorizontal: 16, borderRadius: Radius.md },
    md: { paddingVertical: 14, paddingHorizontal: 28, borderRadius: Radius.lg },
    lg: { paddingVertical: 18, paddingHorizontal: 40, borderRadius: Radius.xl },
  };

  const textSizes = {
    sm: Typography.sm,
    md: Typography.md,
    lg: Typography.lg,
  };

  const gradients: Record<string, [string, string]> = {
    primary:   [Colors.primary, Colors.primaryMid],
    secondary: [Colors.primaryPastel, Colors.primaryLight],
    ghost:     ['transparent', 'transparent'],
    danger:    ['#EF5350', '#C62828'],
  };

  const textColors: Record<string, string> = {
    primary:   Colors.white,
    secondary: Colors.primaryDark,
    ghost:     Colors.primaryDark,
    danger:    Colors.white,
  };

  return (
    <AnimatedTouchable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      disabled={disabled}
      style={[
        animStyle,
        fullWidth && { width: '100%' },
        style,
        disabled && { opacity: 0.5 },
      ]}
    >
      <LinearGradient
        colors={gradients[variant]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.inner,
          sizeStyles[size],
          variant === 'ghost' && styles.ghostBorder,
          ...(Shadow.md ? [Shadow.md] : []),
        ]}
      >
        {icon && <View style={styles.iconWrap}>{icon}</View>}
        <Text
          style={[
            styles.label,
            { fontSize: textSizes[size], color: textColors[variant] },
            textStyle,
          ]}
        >
          {label}
        </Text>
      </LinearGradient>
    </AnimatedTouchable>
  );
};

// ─── Icon-only round button ─────────────────────────────────────────
interface IconButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  size?: number;
  style?: ViewStyle;
  color?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  onPress,
  children,
  size = 44,
  style,
  color = Colors.white,
}) => {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedTouchable
      onPress={onPress}
      onPressIn={() => { scale.value = withSpring(0.88, { damping: 15, stiffness: 400 }); }}
      onPressOut={() => { scale.value = withSpring(1, { damping: 12, stiffness: 300 }); }}
      activeOpacity={1}
      style={[
        animStyle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          ...Shadow.sm,
        },
        style,
      ]}
    >
      {children}
    </AnimatedTouchable>
  );
};

const styles = StyleSheet.create({
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Typography.fontBold,
    letterSpacing: 0.3,
  },
  iconWrap: {
    marginRight: 8,
  },
  ghostBorder: {
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
});
