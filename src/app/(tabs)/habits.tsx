import { HabitCardGrid } from '@/components/habit-card';
import { CheckIn, Habit, listCheckIns, listHabits, onDatabaseMutation, todayKey } from '@/db/habits';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Habits() {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [today, setToday] = useState(() => todayKey());

  const syncToday = useCallback(() => {
    const next = todayKey();
    setToday((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncToday();
    });
    return () => sub.remove();
  }, [syncToday]);

  const load = useCallback(async () => {
    setError('');
    try {
      const [nextHabits, nextLogs] = await Promise.all([listHabits(), listCheckIns()]);
      setHabits(nextHabits);
      setLogs(nextLogs);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { syncToday(); void load(); }, [load, syncToday]));

  useEffect(() => {
    return onDatabaseMutation((source) => {
      if (source === 'sync' || source === 'reset') {
        void load();
      }
    });
  }, [load]);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 116, 134) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              haptics.light();
              void load();
            }}
            tintColor={palette.chartGreen}
            colors={[palette.chartGreen]}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Habits</Text>
          <View style={styles.headerIcon}>
            <Feather name="activity" size={18} color={palette.textMuted} />
          </View>
        </View>

        {loading && habits.length === 0 ? (
          <View style={styles.state}>
            <ActivityIndicator color={palette.chartGreen} />
            <Text style={styles.stateText}>Loading habits…</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Couldn’t load your habits</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable onPress={() => void load()} style={styles.retry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : habits.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Feather name="grid" size={20} color={palette.chartGreen} />
            </View>
            <Text style={styles.emptyTitle}>No habits yet</Text>
            <Text style={styles.stateText}>Add a habit and your progress will appear here.</Text>
          </View>
        ) : (
          <HabitCardGrid habits={habits} logs={logs} onChanged={load} today={today} />
        )}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add habit"
        onPress={() => {
          haptics.light();
          router.push('/habit/new');
        }}
        style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}
      >
        <Feather name="plus" size={24} color={palette.fabIcon} />
      </Pressable>
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: palette.bg },
    content: { paddingHorizontal: 18, gap: 19 },
    header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    headerTitle: { color: palette.text, fontSize: 27, fontFamily: fonts.bold, textAlign: 'center' },
    headerIcon: {
      position: 'absolute',
      right: 0,
      width: 38,
      height: 38,
      borderRadius: 20,
      backgroundColor: palette.pillBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
    },
    state: { paddingVertical: 45, alignItems: 'center', gap: 10 },
    stateText: { color: palette.textMuted, fontSize: 12, lineHeight: 18, fontFamily: fonts.regular },
    emptyCard: {
      padding: 20,
      borderRadius: 22,
      gap: 8,
      backgroundColor: palette.cardEmpty,
      borderWidth: 1,
      borderColor: palette.border,
    },
    emptyIcon: {
      width: 39,
      height: 39,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.emptyIconBg,
      marginBottom: 4,
    },
    emptyTitle: { color: palette.textPrimary, fontSize: 17, fontFamily: fonts.semibold },
    retry: {
      alignSelf: 'flex-start',
      backgroundColor: palette.retryBg,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 15,
      marginTop: 2,
    },
    retryText: { color: palette.retryText, fontSize: 12, fontFamily: fonts.semibold },
    addButton: {
      position: 'absolute',
      right: 19,
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.fabBg,
      boxShadow: palette.fabShadow,
    },
  });
}
