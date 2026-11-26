import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Habit, CheckIn, listHabits, listCheckIns } from '@/db/habits';
import { colors } from '@/theme/colors';

function monthDate(offset: number) { const now = new Date(); return new Date(now.getFullYear(), now.getMonth() + offset, 1); }
function dateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }

export default function Home() {
  const insets = useSafeAreaInsets();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [monthOffset, setMonthOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      setError('');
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

  const month = monthDate(monthOffset);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const monthLogs = useMemo(() => logs.filter((log) => log.date.startsWith(monthKey)), [logs, monthKey]);
  const completedToday = logs.filter((log) => log.date === dateKey(new Date())).length;

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 116, 134) }]} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.pink} />}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonthOffset((offset) => offset - 1)} style={styles.monthArrow}><Feather name="chevron-left" size={19} color="#aaa" /></Pressable>
          <View style={styles.monthHeading}><Text style={styles.monthName}>{month.toLocaleDateString(undefined, { month: 'long' })}</Text><Text style={styles.monthYear}>{month.getFullYear()}</Text></View>
          <View style={styles.headerRight}><View style={styles.todayBadge}><Feather name="check" size={11} color="#fff" /><Text style={styles.todayCount}>{completedToday}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={monthOffset === 0} onPress={() => setMonthOffset((offset) => Math.min(0, offset + 1))} style={[styles.monthArrow, monthOffset === 0 && styles.disabled]}><Feather name="chevron-right" size={19} color="#aaa" /></Pressable></View>
        </View>

        <View style={styles.summaryRow}><View><Text style={styles.eyebrow}>YOUR JOURNAL</Text><Text style={styles.summaryText}>{monthLogs.length} {monthLogs.length === 1 ? 'check-in' : 'check-ins'} this month</Text></View><Text style={styles.activeHabits}>{habits.length} {habits.length === 1 ? 'habit' : 'habits'}</Text></View>

        {loading && logs.length === 0 ? <View style={styles.state}><ActivityIndicator color={colors.pink} /><Text style={styles.stateText}>Loading your journal…</Text></View> : error ? (
          <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Couldn’t load your journal</Text><Text style={styles.stateText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        ) : monthLogs.length === 0 ? (
          <View style={styles.emptyCard}><View style={styles.emptyIcon}><Feather name="book-open" size={20} color={colors.pink} /></View><Text style={styles.emptyTitle}>{monthOffset === 0 ? 'A fresh page' : 'No check-ins this month'}</Text><Text style={styles.stateText}>Your habit check-ins will show up here, one day at a time.</Text></View>
        ) : (
          <View style={styles.entries}>
            {monthLogs.map((log) => {
              const habit = habits.find((item) => item.id === log.habit_id) ?? null;
              const date = new Date(`${log.date}T12:00:00`);
              const time = new Date(log.completed_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
              return (
                <Pressable key={log.id} accessibilityRole="button" accessibilityLabel={`Edit ${habit?.title ?? 'habit'} check-in on ${log.date}`} onPress={() => router.push(`/checkin/edit/${log.id}`)} style={[styles.entryCard, { borderLeftColor: habit?.color ?? colors.pink }]}>
                  <View style={styles.entryTop}><View style={styles.entryDate}><Text style={styles.weekday}>{date.toLocaleDateString(undefined, { weekday: 'short' })}</Text><Text style={styles.dayNumber}>{date.getDate()}</Text></View><View style={styles.entryBody}><View style={styles.entryTitleRow}><Text numberOfLines={1} style={styles.entryTitle}>{habit?.title ?? 'Habit'}</Text><Text style={styles.entryTime}>{time}</Text></View>{!!habit?.description && <Text numberOfLines={2} style={styles.entryDescription}>{habit.description}</Text>}<View style={styles.entryFooter}><View style={styles.checkBadge}><Feather name="check" size={10} color={habit?.color ?? colors.pink} /><Text style={[styles.checkBadgeText, { color: habit?.color ?? colors.pink }]}>Completed</Text></View><View style={[styles.habitColor, { backgroundColor: habit?.color ?? colors.pink }]} /></View></View></View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Add a habit" onPress={() => router.push('/habit/new')} style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}><Feather name="plus" size={24} color="#080808" /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' }, content: { paddingHorizontal: 19, gap: 19 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, monthArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#151515', alignItems: 'center', justifyContent: 'center' }, monthHeading: { flexDirection: 'row', alignItems: 'baseline', gap: 7 }, monthName: { color: '#fff', fontSize: 24, fontWeight: '700' }, monthYear: { color: '#888', fontSize: 12, fontWeight: '500' }, headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 }, todayBadge: { minWidth: 43, height: 27, paddingHorizontal: 9, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#242424' }, todayCount: { color: '#fff', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] }, disabled: { opacity: 0.35 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 1 }, eyebrow: { color: '#707070', fontSize: 10, letterSpacing: 1.3, fontWeight: '700' }, summaryText: { color: '#aaa', fontSize: 13, marginTop: 4 }, activeHabits: { color: '#717171', fontSize: 12 },
  entries: { gap: 10 }, entryCard: { minHeight: 116, padding: 13, borderRadius: 21, backgroundColor: '#101010', borderWidth: 1, borderColor: '#202020', borderLeftWidth: 2.5, gap: 9 }, entryTop: { flexDirection: 'row', gap: 12 }, entryDate: { width: 37, height: 47, borderRadius: 13, backgroundColor: '#1c1c1c', alignItems: 'center', justifyContent: 'center', gap: 1 }, weekday: { color: '#898989', textTransform: 'uppercase', fontSize: 9, fontWeight: '700' }, dayNumber: { color: '#f4f4f4', fontSize: 19, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }, entryBody: { flex: 1, minWidth: 0, gap: 7 }, entryTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }, entryTitle: { color: '#f6f6f6', fontSize: 15, fontWeight: '600', flex: 1 }, entryTime: { color: '#888', fontSize: 11, fontVariant: ['tabular-nums'] }, entryDescription: { color: '#a0a0a0', fontSize: 12, lineHeight: 16 }, entryFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 1 }, checkBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 10, backgroundColor: '#1b1b1b' }, checkBadgeText: { fontSize: 9, fontWeight: '600' }, habitColor: { width: 7, height: 7, borderRadius: 4 },
  state: { paddingVertical: 45, alignItems: 'center', gap: 10 }, stateText: { color: '#828282', fontSize: 12, lineHeight: 18 }, emptyCard: { padding: 20, borderRadius: 22, gap: 8, backgroundColor: '#111', borderWidth: 1, borderColor: '#202020' }, emptyIcon: { width: 39, height: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2a171d', marginBottom: 4 }, emptyTitle: { color: '#f5f5f5', fontSize: 17, fontWeight: '600' }, retry: { alignSelf: 'flex-start', backgroundColor: '#242424', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 15, marginTop: 2 }, retryText: { color: '#fff', fontSize: 12, fontWeight: '600' }, addButton: { position: 'absolute', right: 19, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', boxShadow: '0 3px 15px rgba(255,255,255,0.17)' },
});