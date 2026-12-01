import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold';
import { AuthProvider } from '@/auth/auth-provider';
import { AccountSwitchModal } from '@/components/account-switch-modal';
import { DEFAULT_MASCOT_ID } from '@/constants/mascots';
import { getDatabase } from '@/db/database';
import { getSetting, isOnboardingCompleted, onDatabaseMutation } from '@/db/habits';
import { AppState, View, ActivityIndicator, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fonts } from '@/theme/fonts';
import { ThemeProvider, useAppTheme } from '@/theme/theme-provider';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import { initHapticsPreference } from '@/utils/haptics';
import {
  configureNotifications,
  isNotificationsSupported,
  scheduleNotificationSync,
} from '@/utils/notifications';
import { scheduleWidgetSync } from '@/widgets/widget-sync';

function useNotificationObserver(canNavigate: boolean) {
  useEffect(() => {
    if (!canNavigate || !isNotificationsSupported()) return;

    const redirect = (notification: Notifications.Notification) => {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) {
        if (url === '/(tabs)') {
          router.navigate('/(tabs)');
        } else {
          router.push(url);
        }
        Notifications.clearLastNotificationResponse();
      }
    };

    try {
      const lastResponse = Notifications.getLastNotificationResponse();
      if (lastResponse?.notification) {
        redirect(lastResponse.notification);
      }

      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        redirect(response.notification);
      });

      return () => {
        subscription.remove();
      };
    } catch {
      return undefined;
    }
  }, [canNavigate]);
}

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

  useNotificationObserver(Boolean(ready && themeLoaded && onboardingCompleted && (fontsLoaded || fontError)));

  useEffect(() => {
    configureNotifications();
  }, []);

  useEffect(() => {
    let active = true;
    getDatabase()
      .then(async () => {
        const [completed] = await Promise.all([
          isOnboardingCompleted(),
          initHapticsPreference(),
        ]);
        if (!active) return;
        setOnboardingCompleted(completed);
        setReady(true);
        scheduleWidgetSync();
        scheduleNotificationSync();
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
      scheduleNotificationSync();
      void initHapticsPreference();
      void isOnboardingCompleted()
        .then((completed) => {
          setOnboardingCompleted((prev) => (prev === completed ? prev : completed));
        })
        .catch(() => {});
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        scheduleWidgetSync();
        scheduleNotificationSync();
      }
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
      <AccountSwitchModal />
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
