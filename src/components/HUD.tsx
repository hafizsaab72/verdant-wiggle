/**
 * HUD — Clean Minimalist Tactile redesign
 *
 * Layout: [↺ icon]   [glass pill: LEVEL / N ♥♥♥]   [⚙ icon]
 *
 * • Capsule: glassmorphism (rgba white + border)
 * • "LEVEL" label: 10px uppercase, letter-spacing 1px, textSecondary
 * • Number + hearts on one row
 * • Buttons: plain icons, no background circle (pressed state adds subtle bg)
 */

import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Spacing, Typography, Shadow } from '../theme';

interface HUDProps {
  levelId:    number;
  hearts:     number;   // 0-3
  onRestart:  () => void;
  onSettings: () => void;
}

const MAX_HEARTS = 3;

// Small heart indicator — colored circle for filled, outlined for empty
const Heart: React.FC<{ filled: boolean }> = ({ filled }) => (
  <Text style={[styles.heart, { color: filled ? Colors.accentPrimary : Colors.bgSecondary }]}>
    {filled ? '♥' : '♡'}
  </Text>
);

// Icon button — 44×44 touch target, no bg normally, pill bg when pressed
const IconBtn: React.FC<{ label: string; onPress: () => void }> = ({ label, onPress }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
  >
    <Text style={styles.iconBtnText}>{label}</Text>
  </Pressable>
);

export const HUD: React.FC<HUDProps> = ({ levelId, hearts, onRestart, onSettings }) => (
  <View style={styles.container}>

    {/* Left: restart */}
    <IconBtn label="↺" onPress={onRestart} />

    {/* Center: glassmorphic level capsule */}
    <View style={[styles.capsule, Shadow.sm]}>
      <Text style={styles.levelLabel}>LEVEL</Text>
      <View style={styles.levelRow}>
        <Text style={styles.levelNumber}>{levelId}</Text>
        <View style={styles.heartsRow}>
          {Array.from({ length: MAX_HEARTS }).map((_, i) => (
            <Heart key={i} filled={i < hearts} />
          ))}
        </View>
      </View>
    </View>

    {/* Right: settings */}
    <IconBtn label="⚙" onPress={onSettings} />

  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical:   Spacing.sm,
  },

  // ── Icon buttons ──────────────────────────────────────────────────────
  iconBtn: {
    width:          44,
    height:         44,
    borderRadius:   22,
    alignItems:     'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
  },
  iconBtnText: {
    fontSize:   20,
    color:      Colors.textSecondary,
    lineHeight: 24,
  },

  // ── Center capsule — glassmorphism ────────────────────────────────────
  capsule: {
    width:             140,
    height:            52,
    borderRadius:      26,
    backgroundColor:   Colors.glassBg,
    borderWidth:       1,
    borderColor:       Colors.glassBorder,
    alignItems:        'center',
    justifyContent:    'center',
    paddingHorizontal: Spacing.md,
    paddingVertical:   Spacing.xs,
    gap:               1,
  },

  levelLabel: {
    fontFamily:    Typography.fontSemiBold,
    fontSize:      10,
    letterSpacing: 1,
    color:         Colors.textSecondary,
    textTransform: 'uppercase',
  },

  levelRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            6,
  },

  levelNumber: {
    fontFamily: Typography.fontBlack,
    fontSize:   20,
    color:      Colors.textPrimary,
    lineHeight: 24,
  },

  heartsRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           1,
  },

  heart: {
    fontSize:   12,
    lineHeight: 16,
  },
});
