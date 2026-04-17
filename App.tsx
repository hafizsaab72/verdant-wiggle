import React, { useEffect, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { NavigationContainer } from '@react-navigation/native';
import {
  createStackNavigator,
  CardStyleInterpolators,
  TransitionSpecs,
} from '@react-navigation/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootStackParamList } from './src/types';
import { SoundService }     from './src/services/soundService';
import { useGameStore }     from './src/store/gameStore';
import { SplashScreen as AppSplash }      from './src/screens/SplashScreen';
import { HomeScreen }                      from './src/screens/HomeScreen';
import { LevelSelectScreen }               from './src/screens/LevelSelectScreen';
import { GameScreen }                      from './src/screens/GameScreen';
import { LevelCompleteScreen }             from './src/screens/LevelCompleteScreen';
import { SettingsScreen }                  from './src/screens/SettingsScreen';

// Keep native splash visible while loading fonts
SplashScreen.preventAutoHideAsync();

const Stack = createStackNavigator<RootStackParamList>();

// ─── Custom transition: smooth fade + slide ──────────────────────────
const FadeSlide = {
  gestureEnabled: false,
  transitionSpec: {
    open:  TransitionSpecs.FadeInFromBottomAndroidSpec,
    close: TransitionSpecs.FadeOutToBottomAndroidSpec,
  },
  cardStyleInterpolator: CardStyleInterpolators.forFadeFromBottomAndroid,
};

const SlideFromRight = {
  gestureEnabled: true,
  transitionSpec: {
    open:  { animation: 'spring' as const, config: { damping: 20, stiffness: 200 } },
    close: { animation: 'spring' as const, config: { damping: 20, stiffness: 200 } },
  },
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
};

// ─── App root ────────────────────────────────────────────────────────
export default function App() {
  const soundEnabled = useGameStore(s => s.settings.soundEnabled);

  // Initialise sounds once on mount; keep enabled flag in sync
  useEffect(() => {
    SoundService.init();
  }, []);
  useEffect(() => {
    SoundService.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  const onLayoutRootView = useCallback(async () => {
    if (fontsLoaded) {
      await SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <View style={styles.root} onLayout={onLayoutRootView}>
          <StatusBar style="light" />
          <NavigationContainer>
            <Stack.Navigator
              initialRouteName="Splash"
              screenOptions={{ headerShown: false }}
            >
              <Stack.Screen
                name="Splash"
                component={AppSplash}
                options={{ ...FadeSlide, animationEnabled: false }}
              />
              <Stack.Screen
                name="Home"
                component={HomeScreen}
                options={FadeSlide}
              />
              <Stack.Screen
                name="LevelSelect"
                component={LevelSelectScreen}
                options={SlideFromRight}
              />
              <Stack.Screen
                name="Game"
                component={GameScreen}
                options={SlideFromRight}
              />
              <Stack.Screen
                name="LevelComplete"
                component={LevelCompleteScreen}
                options={FadeSlide}
              />
              <Stack.Screen
                name="Settings"
                component={SettingsScreen}
                options={SlideFromRight}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
