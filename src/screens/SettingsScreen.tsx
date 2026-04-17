import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
  StatusBar,
  ScrollView,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types';
import { useGameStore } from '../store/gameStore';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';

type Props = { navigation: StackNavigationProp<RootStackParamList, 'Settings'> };

// ─── Setting row ──────────────────────────────────────────────────────
interface SettingRowProps {
  emoji: string;
  label: string;
  description: string;
  value: boolean;
  onToggle: (v: boolean) => void;
}

const SettingRow: React.FC<SettingRowProps> = ({
  emoji,
  label,
  description,
  value,
  onToggle,
}) => {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[styles.settingRow, style, Shadow.sm]}>
      <View style={styles.settingLeft}>
        <Text style={styles.settingEmoji}>{emoji}</Text>
        <View style={styles.settingText}>
          <Text style={styles.settingLabel}>{label}</Text>
          <Text style={styles.settingDesc}>{description}</Text>
        </View>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          scale.value = withSpring(0.97, { damping: 12 }, () => {
            scale.value = withSpring(1, { damping: 12 });
          });
          onToggle(v);
        }}
        trackColor={{ false: Colors.cellBorder, true: Colors.primary }}
        thumbColor={value ? Colors.white : Colors.offWhite}
        ios_backgroundColor={Colors.cellBorder}
      />
    </Animated.View>
  );
};

// ─── Danger button row ───────────────────────────────────────────────
interface DangerRowProps {
  emoji: string;
  label: string;
  description: string;
  onPress: () => void;
}

const DangerRow: React.FC<DangerRowProps> = ({ emoji, label, description, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    style={[styles.settingRow, styles.dangerRow, Shadow.sm]}
  >
    <View style={styles.settingLeft}>
      <Text style={styles.settingEmoji}>{emoji}</Text>
      <View style={styles.settingText}>
        <Text style={[styles.settingLabel, { color: Colors.error }]}>{label}</Text>
        <Text style={styles.settingDesc}>{description}</Text>
      </View>
    </View>
    <Text style={styles.chevron}>›</Text>
  </TouchableOpacity>
);

// ─── Info card ───────────────────────────────────────────────────────
const InfoCard: React.FC = () => {
  const progress   = useGameStore((s) => s.progress);
  const completed  = Object.values(progress).filter((p) => p.completed).length;
  const totalStars = Object.values(progress).reduce((sum, p) => sum + p.stars, 0);

  return (
    <View style={[styles.infoCard, Shadow.sm]}>
      <Text style={styles.infoTitle}>Your Progress</Text>
      <View style={styles.infoRow}>
        <View style={styles.infoItem}>
          <Text style={styles.infoVal}>{completed}</Text>
          <Text style={styles.infoKey}>Levels</Text>
        </View>
        <View style={styles.infoSep} />
        <View style={styles.infoItem}>
          <Text style={styles.infoVal}>⭐ {totalStars}</Text>
          <Text style={styles.infoKey}>Stars</Text>
        </View>
        <View style={styles.infoSep} />
        <View style={styles.infoItem}>
          <Text style={styles.infoVal}>v1.0</Text>
          <Text style={styles.infoKey}>Version</Text>
        </View>
      </View>
    </View>
  );
};

// ─── Settings screen ──────────────────────────────────────────────────
export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const settings      = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetProgress = useGameStore((s) => s.resetAllProgress);

  const handleReset = () => {
    Alert.alert(
      'Reset All Progress',
      'This will erase all your completed levels and stars. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetProgress();
            Alert.alert('Done', 'Progress has been reset.');
          },
        },
      ]
    );
  };

  return (
    <LinearGradient
      colors={[Colors.bgGradientTop, Colors.bgGradientBottom]}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <InfoCard />

        {/* Section: Gameplay */}
        <Text style={styles.sectionLabel}>Gameplay</Text>

        <SettingRow
          emoji="🔊"
          label="Sound Effects"
          description="Play sounds on moves and completion"
          value={settings.soundEnabled}
          onToggle={(v) => updateSettings({ soundEnabled: v })}
        />
        <SettingRow
          emoji="📳"
          label="Haptic Feedback"
          description="Vibrate on moves and actions"
          value={settings.hapticsEnabled}
          onToggle={(v) => updateSettings({ hapticsEnabled: v })}
        />
        <SettingRow
          emoji="♿"
          label="Colour-Blind Mode"
          description="Use patterns alongside colours"
          value={settings.colorBlindMode}
          onToggle={(v) => updateSettings({ colorBlindMode: v })}
        />

        {/* Section: Data */}
        <Text style={styles.sectionLabel}>Data</Text>

        <DangerRow
          emoji="🗑️"
          label="Reset Progress"
          description="Erase all completed levels and stars"
          onPress={handleReset}
        />

        {/* About */}
        <Text style={styles.sectionLabel}>About</Text>
        <View style={[styles.aboutCard, Shadow.sm]}>
          <Text style={styles.aboutEmoji}>🐍</Text>
          <Text style={styles.aboutTitle}>Verdant Wiggle</Text>
          <Text style={styles.aboutSub}>By Paxie Games</Text>
          <Text style={styles.aboutDesc}>
            A calm, handcrafted snake puzzle. Guide your snake to the exit,
            no timers, no stress — just clever moves and satisfying slides.
          </Text>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  backText: { color: Colors.white, fontSize: 22, fontFamily: Typography.fontBold },
  headerTitle: {
    fontFamily: Typography.fontBlack, fontSize: Typography.xxl,
    color: Colors.white, letterSpacing: 0.5,
  },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: 40 },
  sectionLabel: {
    fontFamily: Typography.fontBold, fontSize: Typography.sm,
    color: Colors.textMuted, textTransform: 'uppercase',
    letterSpacing: 1.5, marginTop: Spacing.lg, marginBottom: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  settingRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm,
    justifyContent: 'space-between',
  },
  dangerRow: {
    borderWidth: 1, borderColor: '#FFCDD2',
    backgroundColor: '#FFF8F8',
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  settingEmoji: { fontSize: 28, marginRight: Spacing.md },
  settingText: { flex: 1 },
  settingLabel: {
    fontFamily: Typography.fontBold, fontSize: Typography.md,
    color: Colors.textDark,
  },
  settingDesc: {
    fontFamily: Typography.fontRegular, fontSize: Typography.xs,
    color: Colors.textMid, marginTop: 2,
  },
  chevron: { fontSize: 22, color: Colors.error, opacity: 0.7 },
  infoCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.lg, marginBottom: Spacing.sm,
    alignItems: 'center',
  },
  infoTitle: {
    fontFamily: Typography.fontExtraBold, fontSize: Typography.lg,
    color: Colors.primaryDark, marginBottom: Spacing.md,
  },
  infoRow: { flexDirection: 'row', gap: Spacing.xl, alignItems: 'center' },
  infoItem: { alignItems: 'center' },
  infoVal: { fontFamily: Typography.fontBlack, fontSize: Typography.xl, color: Colors.primaryDark },
  infoKey: { fontFamily: Typography.fontRegular, fontSize: Typography.xs, color: Colors.textMid, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoSep: { width: 1, height: 36, backgroundColor: Colors.primaryPastel },
  aboutCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.lg, alignItems: 'center',
  },
  aboutEmoji: { fontSize: 48, marginBottom: Spacing.sm },
  aboutTitle: { fontFamily: Typography.fontBlack, fontSize: Typography.xl, color: Colors.primaryDark },
  aboutSub: { fontFamily: Typography.fontSemiBold, fontSize: Typography.sm, color: Colors.textMid, marginBottom: Spacing.sm },
  aboutDesc: { fontFamily: Typography.fontRegular, fontSize: Typography.sm, color: Colors.textMid, textAlign: 'center', lineHeight: 20 },
});
