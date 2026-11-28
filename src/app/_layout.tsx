import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from '@expo-google-fonts/geist';
import { DEFAULT_MASCOT_ID } from '@/constants/mascots';
import { getDatabase } from '@/db/database';
import { getSetting, isOnboardingCompleted, onDatabaseMutation } from '@/db/habits';
import { AppState, View, ActivityIndicator, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fonts } from '@/theme/fonts';
import { ThemeProvider, useAppTheme } from '@/theme/theme-provider';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import { scheduleWidgetSync } from '@/widgets/widget-sync';

function RootNavigator() {
  const { isDark, palette, themeLoaded } = useAppTheme();
  const [fontsLoaded, fontError] = useFonts({
    Archivo_800ExtraBold,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });
  const [ready, setReady] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getDatabase()
      .then(async () => {
        const completed = await isOnboardingCompleted();
        if (!active) return;
        setOnboardingCompleted(completed);
        setReady(true);
        scheduleWidgetSync();
        if (completed) {
          void getSetting('mascot', DEFAULT_MASCOT_ID)
            .then((storedMascot) => syncAppIconWithMascot(storedMascot))
            .catch(() => {});
        }
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const unsubscribeDb = onDatabaseMutation(() => {
      scheduleWidgetSync();
      void isOnboardingCompleted()
        .then((completed) => {
          setOnboardingCompleted((prev) => (prev === completed ? prev : completed));
        })
        .catch(() => {});
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') scheduleWidgetSync();
    });
    return () => {
      unsubscribeDb();
      sub.remove();
    };
  }, [ready]);

  if (!ready || !themeLoaded || onboardingCompleted === null || (!fontsLoaded && !fontError)) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.bg,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {error ? (
          <Text style={{ color: palette.text, textAlign: 'center', fontFamily: fonts.regular }}>
            Could not open local database: {error}
          </Text>
        ) : (
          <ActivityIndicator color={palette.pink} />
        )}
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg } }}>
        <Stack.Protected guard={onboardingCompleted} redirectTo="/onboarding">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="habit/[id]"
            options={{
              headerShown: false,
              presentation: 'transparentModal',
              animation: 'none',
              gestureEnabled: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen
            name="habit/new"
            options={{
              presentation: 'transparentModal',
              animation: 'slide_from_bottom',
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen
            name="habit/edit/[id]"
            options={{
              presentation: 'transparentModal',
              animation: 'slide_from_bottom',
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen name="checkin/edit/[id]" options={{ presentation: 'modal', headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!onboardingCompleted} redirectTo="/(tabs)">
          <Stack.Screen
            name="onboarding"
            options={{
              headerShown: false,
              animation: 'fade',
              gestureEnabled: false,
            }}
          />
        </Stack.Protected>
      </Stack>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}
