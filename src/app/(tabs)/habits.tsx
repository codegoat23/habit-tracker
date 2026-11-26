import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Habit, CheckIn, listHabits, listCheckIns, createCheckIn, deleteCheckIn, todayKey } from '@/db/habits';
import { colors } from '@/theme/colors';

const WEEKS = 8;
function keyFor(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function mondayFor(date: Date) { const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); return start; }
function tinted(color: string, alpha: string) { return /^#[\da-f]{6}$/i.test(color) ? `${color}${alpha}` : '#252525'; }

export default function Habits() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const columns = width < 355 ? 1 : 2;
  const load = async () => {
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
  };
  useFocusEffect(useCallback(() => { void load(); }, []));
  const weekCells = useMemo(() => {
    const currentMonday = mondayFor(new Date());
    const firstDay = new Date(currentMonday);
    firstDay.setDate(firstDay.getDate() - (WEEKS - 1) * 7);
    return Array.from({ length: WEEKS * 7 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(date.getDate() + index);
      return { date, key: keyFor(date), future: date.getTime() > new Date().getTime() };
    });
  }, []);
  const today = todayKey();
  const cardWidth = columns === 1 ? '100%' : '48%';

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 116, 134) }]} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.green} />}>
        <View style={styles.header}><View><Text style={styles.headerTitle}>Habits</Text><Text style={styles.headerSubtitle}>{habits.length} {habits.length === 1 ? 'ritual' : 'rituals'} in progress</Text></View><View style={styles.headerIcon}><Feather name="activity" size={18} color="#aaa" /></View></View>

        {loading && habits.length === 0 ? <View style={styles.state}><ActivityIndicator color={colors.green} /><Text style={styles.stateText}>Loading habits…</Text></View> : error ? (
          <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Couldn’t load your habits</Text><Text style={styles.stateText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        ) : habits.length === 0 ? (
          <View style={styles.emptyCard}><View style={styles.emptyIcon}><Feather name="grid" size={20} color={colors.green} /></View><Text style={styles.emptyTitle}>No habits yet</Text><Text style={styles.stateText}>Add a habit and your progress will appear here.</Text></View>
        ) : (
          <View style={styles.grid}>
            {habits.map((habit) => {
              const habitLogs = logs.filter((log) => log.habit_id === habit.id);
              const loggedDays = new Set(habitLogs.map((log) => log.date));
              const hasToday = loggedDays.has(today);
              const weeks = Array.from({ length: WEEKS }, (_, week) => weekCells.slice(week * 7, week * 7 + 7));
              return (
                <View key={habit.id} style={[styles.habitCard, { width: cardWidth, borderColor: tinted(habit.color, '30') }]}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${habit.title} analysis`} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })} style={styles.habitContent}>
                    <View style={styles.habitTitleRow}><View style={[styles.colorMark, { backgroundColor: habit.color, boxShadow: `0 0 10px ${tinted(habit.color, '88')}` }]} /><Text numberOfLines={1} style={styles.habitName}>{habit.title}</Text><Text style={styles.weeklyGoal}>{habit.target_per_week}×</Text></View>
                    <View style={[styles.heatmapCard, { backgroundColor: tinted(habit.color, '14') }]}>
                      <View style={styles.weekdayLabels}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
                      <View style={styles.heatmapColumns}>{weeks.map((week, weekIndex) => <View key={weekIndex} style={styles.heatmapColumn}>{week.map((day) => {
                        const active = loggedDays.has(day.key);
                        return <View key={day.key} style={[styles.heatCell, { backgroundColor: day.future ? '#242424' : active ? habit.color : '#28282c', opacity: day.future ? 0.22 : active ? 0.76 + ((day.date.getDate() % 3) * 0.1) : 1 }]} />;
                      })}</View>)}</View>
                    </View>
                    <View style={styles.historyLine}><Text style={styles.historyText}>{habitLogs.length} {habitLogs.length === 1 ? 'check-in' : 'check-ins'}</Text><Text style={styles.historyHint}>8 weeks</Text></View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={hasToday ? `Undo ${habit.title} check-in` : `Check in ${habit.title}`} onPress={async () => {
                    try {
                      const todayLog = habitLogs.find((log) => log.date === today);
                      if (todayLog) await deleteCheckIn(todayLog.id);
                      else await createCheckIn(habit.id);
                      await load();
                    } catch (cause) {
                      Alert.alert('Could not update check-in', String(cause));
                    }
                  }} style={[styles.checkinButton, { backgroundColor: hasToday ? tinted(habit.color, '22') : '#dedee2' }]}>
                    <Feather name={hasToday ? 'check' : 'plus'} size={14} color={hasToday ? habit.color : '#111'} /><Text style={[styles.checkinText, { color: hasToday ? habit.color : '#151515' }]}>{hasToday ? 'Done today' : 'Check-in'}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Add habit" onPress={() => router.push('/habit/new')} style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}><Feather name="plus" size={24} color="#111" /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' }, content: { paddingHorizontal: 18, gap: 19 }, header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headerTitle: { color: '#f7f7f7', fontSize: 27, fontWeight: '700' }, headerSubtitle: { marginTop: 3, color: '#777', fontSize: 12 }, headerIcon: { width: 38, height: 38, borderRadius: 20, backgroundColor: '#191919', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }, habitCard: { minHeight: 212, padding: 12, borderRadius: 21, borderWidth: 1, backgroundColor: '#111', gap: 10 }, habitContent: { gap: 10 }, habitTitleRow: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 7 }, colorMark: { width: 7, height: 7, borderRadius: 4 }, habitName: { flex: 1, color: '#f4f4f4', fontSize: 13, fontWeight: '600' }, weeklyGoal: { color: '#777', fontSize: 10, fontVariant: ['tabular-nums'] }, heatmapCard: { minHeight: 112, padding: 8, borderRadius: 13, flexDirection: 'row', gap: 6 }, weekdayLabels: { width: 9, justifyContent: 'space-between', paddingVertical: 1 }, weekday: { color: '#8b8b8b', fontSize: 7, height: 8, textAlign: 'center' }, heatmapColumns: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 3 }, heatmapColumn: { flex: 1, justifyContent: 'space-between', gap: 3 }, heatCell: { width: '100%', flex: 1, borderRadius: 2 }, historyLine: { flexDirection: 'row', justifyContent: 'space-between' }, historyText: { color: '#a0a0a0', fontSize: 10 }, historyHint: { color: '#676767', fontSize: 9 }, checkinButton: { height: 31, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, checkinText: { fontSize: 11, fontWeight: '700' },
  state: { paddingVertical: 45, alignItems: 'center', gap: 10 }, stateText: { color: '#858585', fontSize: 12, lineHeight: 18 }, emptyCard: { padding: 20, borderRadius: 22, gap: 8, backgroundColor: '#111', borderWidth: 1, borderColor: '#222' }, emptyIcon: { width: 39, height: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#17231b', marginBottom: 4 }, emptyTitle: { color: '#f5f5f5', fontSize: 17, fontWeight: '600' }, retry: { alignSelf: 'flex-start', backgroundColor: '#242424', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 15, marginTop: 2 }, retryText: { color: '#fff', fontSize: 12, fontWeight: '600' }, addButton: { position: 'absolute', right: 19, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', boxShadow: '0 3px 15px rgba(255,255,255,0.17)' },
});