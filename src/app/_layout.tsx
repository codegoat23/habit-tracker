import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from '@expo-google-fonts/geist';
import { getDatabase } from '@/db/database';
import { onDatabaseMutation } from '@/db/habits';
import { AppState, View, ActivityIndicator, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { scheduleWidgetSync } from '@/widgets/widget-sync';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Archivo_800ExtraBold,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    getDatabase()
      .then(() => {
        setReady(true);
        scheduleWidgetSync();
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    if (!ready) return;
    const unsubscribeDb = onDatabaseMutation(() => scheduleWidgetSync());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') scheduleWidgetSync();
    });
    return () => {
      unsubscribeDb();
      sub.remove();
    };
  }, [ready]);
  if (!ready || (!fontsLoaded && !fontError)) return <View style={{flex:1,backgroundColor:colors.bg,alignItems:'center',justifyContent:'center',padding:24}}>{error ? <Text style={{color:'white',textAlign:'center',fontFamily:fonts.regular}}>Could not open local database: {error}</Text> : <ActivityIndicator color={colors.pink}/>}</View>;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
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
      </Stack>
    </GestureHandlerRootView>
  );
}