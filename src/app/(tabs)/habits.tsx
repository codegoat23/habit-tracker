import { HabitCardGrid } from '@/components/habit-card';
import { CheckIn, Habit, listCheckIns, listHabits, todayKey } from '@/db/habits';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Habits() {
  const insets = useSafeAreaInsets();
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

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 116, 134) },
        ]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.green} />}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Habits</Text>
          <View style={styles.headerIcon}>
            <Feather name="activity" size={18} color="#aaa" />
          </View>
        </View>

        {loading && habits.length === 0 ? (
          <View style={styles.state}>
            <ActivityIndicator color={colors.green} />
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
              <Feather name="grid" size={20} color={colors.green} />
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
        onPress={() => router.push('/habit/new')}
        style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}
      >
        <Feather name="plus" size={24} color="#111" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: 18, gap: 19 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#f7f7f7', fontSize: 27, fontFamily: fonts.bold, textAlign: 'center' },
  headerIcon: { position: 'absolute', right: 0, width: 38, height: 38, borderRadius: 20, backgroundColor: '#191919', alignItems: 'center', justifyContent: 'center' },
  state: { paddingVertical: 45, alignItems: 'center', gap: 10 },
  stateText: { color: '#858585', fontSize: 12, lineHeight: 18, fontFamily: fonts.regular },
  emptyCard: { padding: 20, borderRadius: 22, gap: 8, backgroundColor: '#111', borderWidth: 1, borderColor: '#222' },
  emptyIcon: { width: 39, height: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#17231b', marginBottom: 4 },
  emptyTitle: { color: '#f5f5f5', fontSize: 17, fontFamily: fonts.semibold },
  retry: { alignSelf: 'flex-start', backgroundColor: '#242424', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 15, marginTop: 2 },
  retryText: { color: '#fff', fontSize: 12, fontFamily: fonts.semibold },
  addButton: { position: 'absolute', right: 19, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', boxShadow: '0 3px 15px rgba(255,255,255,0.17)' },
});
