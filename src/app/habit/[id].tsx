import { CheckIn, Habit, deleteHabit, listCheckIns, listHabits } from '@/db/habits';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabase } from '@/db/database';

const BG = '#000000';
const CARD = '#141414';
const MUTED = '#888888';
const DAY = 86400000;
const WEEKLY_TARGET = 3;
const weeksInView = 20;
type DetailHabit = Habit & { target_per_week?: number };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function startOfWeek(date: Date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}
function initialsIcon(title: string): keyof typeof MaterialCommunityIcons.glyphMap {
  const name = title.toLowerCase();
  if (/journal|read|book|write/.test(name)) return 'book-open-page-variant';
  if (/run|walk|exercise|workout|fitness/.test(name)) return 'run';
  if (/water|drink|hydr/.test(name)) return 'water-outline';
  if (/meditat|breathe|mindful/.test(name)) return 'meditation';
  if (/sleep|bed/.test(name)) return 'sleep';
  if (/study|learn|course/.test(name)) return 'school-outline';
  return 'star-four-points-outline';
}
function colorWithAlpha(color: string, alpha: string) {
  return /^#[\da-f]{6}$/i.test(color) ? `${color}${alpha}` : `${color}33`;
}
function displayDate(value: string, options: Intl.DateTimeFormatOptions) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, options);
}

export default function HabitDetail() {
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const insets = useSafeAreaInsets();
  const [habit, setHabit] = useState<DetailHabit | null>(null);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [monthOffset, setMonthOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [allHabits, checkIns, db] = await Promise.all([listHabits(true), listCheckIns(id), getDatabase()]);
      const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(habits)');
      const supportsFrequency = columns.some((column) => column.name === 'target_per_week');
      const stored = allHabits.find((item) => item.id === id) ?? null;
      setHabit(stored ? { ...stored, target_per_week: supportsFrequency ? ((stored as DetailHabit).target_per_week || WEEKLY_TARGET) : WEEKLY_TARGET } : null);
      setLogs(checkIns);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const metrics = useMemo(() => {
    const uniqueDays = [...new Set(logs.map((log) => log.date))].sort((a, b) => b.localeCompare(a));
    const today = new Date();
    const todayString = dateKey(today);
    let streak = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!uniqueDays.includes(todayString)) cursor.setDate(cursor.getDate() - 1);
    while (uniqueDays.includes(dateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    let longest = 0;
    let currentRun = 0;
    let previousDay: Date | null = null;
    for (const key of [...uniqueDays].reverse()) {
      const day = new Date(`${key}T12:00:00`);
      currentRun = previousDay && day.getTime() - previousDay.getTime() === DAY ? currentRun + 1 : 1;
      longest = Math.max(longest, currentRun);
      previousDay = day;
    }
    const weekStart = dateKey(startOfWeek(today));
    const checkInsThisWeek = uniqueDays.filter((day) => day >= weekStart && day <= todayString).length;
    const target = habit?.target_per_week || WEEKLY_TARGET;
    const progress = Math.min(100, Math.round((checkInsThisWeek / target) * 100));
    const averageTimestamp = logs.length ? logs.reduce((total, log) => total + new Date(log.completed_at).getTime(), 0) / logs.length : 0;
    const avg = averageTimestamp ? new Date(averageTimestamp) : null;
    return {
      streak,
      longest,
      count: logs.length,
      progress,
      avgTime: avg ? avg.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—',
      avgDate: avg ? avg.toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'No check-ins yet',
      doneThisWeek: checkInsThisWeek,
      target,
      uniqueDays,
    };
  }, [habit, logs]);

  const heatmap = useMemo(() => {
    const today = new Date();
    const newestStart = startOfWeek(today);
    newestStart.setDate(newestStart.getDate() + monthOffset * 28);
    const oldest = new Date(newestStart);
    oldest.setDate(oldest.getDate() - (weeksInView - 1) * 7);
    const days = new Set(logs.map((log) => log.date));
    const cells = Array.from({ length: weeksInView * 7 }, (_, index) => {
      const date = new Date(oldest);
      date.setDate(date.getDate() + index);
      const key = dateKey(date);
      return { key, done: days.has(key), future: date > today, date };
    });
    const first = cells[0]?.date ?? oldest;
    const last = cells[cells.length - 1]?.date ?? today;
    return { cells, from: first, to: last };
  }, [logs, monthOffset]);

  const monthlyLogs = useMemo(() => {
    const groups: { key: string; title: string; entries: CheckIn[] }[] = [];
    for (const log of logs) {
      const month = log.date.slice(0, 7);
      let group = groups.find((item) => item.key === month);
      if (!group) {
        const date = new Date(`${month}-15T12:00:00`);
        group = { key: month, title: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), entries: [] };
        groups.push(group);
      }
      group.entries.push(log);
    }
    return groups;
  }, [logs]);

  if (loading) return <View style={[styles.center, { paddingTop: insets.top }]}><ActivityIndicator color="#f4435d" /><Text style={styles.stateText}>Loading habit insights…</Text></View>;
  if (error) return <View style={[styles.center, { padding: 28, paddingTop: insets.top + 28 }]}><Text style={styles.stateTitle}>Couldn’t load this habit</Text><Text style={styles.stateText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>;
  if (!habit) return <View style={[styles.center, { paddingTop: insets.top }]}><Text style={styles.stateTitle}>Habit not found</Text><Pressable onPress={() => router.back()} style={styles.retry}><Text style={styles.retryText}>Go back</Text></Pressable></View>;

  const accent = habit.color || '#f4435d';
  const icon = initialsIcon(habit.title);
  const started = displayDate(habit.created_at.slice(0, 10), { month: 'short', day: 'numeric' });
  const range = `${heatmap.from.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} — ${heatmap.to.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const metricCard = (key: string, label: string, value: string, foot: string, glyph: React.ReactNode, valueSize = 40) => (
    <View key={key} style={styles.metricCard}>
      <View style={styles.metricTitle}>{glyph}<Text style={styles.metricLabel} numberOfLines={1}>{label}</Text></View>
      <Text style={[styles.metricValue, { color: accent, fontSize: valueSize }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.metricFoot} numberOfLines={1}>{foot}</Text>
      {key === 'progress' && <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${metrics.progress}%`, backgroundColor: accent }]} /></View>}
    </View>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 28, 40) }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit habit" onPress={() => router.push(`/habit/edit/${habit.id}`)} style={styles.headerButton}><Feather name="edit-2" size={19} color="#dedede" /></Pressable>
        <View style={styles.titleBlock}>
          <View style={styles.titleLine}><MaterialCommunityIcons name={icon} size={25} color={accent} /><Text numberOfLines={1} style={styles.title}>{habit.title}</Text></View>
          <Text style={styles.subtitle}>Freq: {habit.target_per_week}x / Week</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close habit details" onPress={() => router.back()} style={styles.headerButton}><Feather name="x" size={23} color="#dedede" /></Pressable>
      </View>

      <View style={[styles.heatCard, { backgroundColor: colorWithAlpha(accent, '24'), borderColor: colorWithAlpha(accent, '42'), boxShadow: `0 8px 28px ${colorWithAlpha(accent, '22')}` }]}>
        <View style={styles.heatGrid}>
          <View style={styles.weekdayColumn}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
          <View style={styles.weeksGrid}>{Array.from({ length: weeksInView }, (_, week) => (
            <View key={week} style={styles.weekColumn}>{heatmap.cells.slice(week * 7, week * 7 + 7).map((cell) => (
              <View key={cell.key} style={[styles.heatCell, { backgroundColor: cell.future ? 'transparent' : cell.done ? accent : '#382a30', opacity: cell.future ? 0 : cell.done ? 0.55 + ((new Date(cell.key).getDate() % 4) * 0.14) : 1 }]} />
            ))}</View>
          ))}</View>
        </View>
        <View style={styles.rangeRow}>
          <Pressable accessibilityLabel="Previous heatmap range" onPress={() => setMonthOffset((offset) => offset - 1)} style={styles.rangeButton}><Feather name="chevron-left" size={19} color="#f2e9ec" /></Pressable>
          <Text style={styles.rangeText}>{range}</Text>
          <Pressable accessibilityLabel="Next heatmap range" onPress={() => setMonthOffset((offset) => Math.min(0, offset + 1))} disabled={monthOffset === 0} style={[styles.rangeButton, monthOffset === 0 && styles.disabled]}><Feather name="chevron-right" size={19} color="#f2e9ec" /></Pressable>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        {metricCard('streak', 'Streak', String(metrics.streak), `Longest ${metrics.longest}`, <Ionicons name="flame" size={17} color="#f2f2f2" />)}
        {metricCard('total', 'Total Check-Ins', String(metrics.count), `Started ${started}`, <MaterialCommunityIcons name="format-list-checks" size={17} color="#f2f2f2" />)}
        {metricCard('time', 'Avg. Log Time', metrics.avgTime, metrics.avgDate, <Feather name="clock" size={16} color="#f2f2f2" />, 34)}
        {metricCard('progress', 'Goal Progress', `${metrics.progress}%`, `${metrics.doneThisWeek} of ${metrics.target} this week`, <Feather name="target" size={17} color="#f2f2f2" />)}
      </View>

      <View style={styles.recordsHeader}><Text style={styles.recordsTitle}>Records</Text><Text style={styles.recordsTotal}>{logs.length}</Text></View>
      {monthlyLogs.length === 0 ? <View style={styles.emptyRecords}><Text style={styles.emptyTitle}>Your history starts here</Text><Text style={styles.emptyText}>Check in to this habit and your records will show up here.</Text></View> : monthlyLogs.map((month) => (
        <View key={month.key} style={styles.monthSection}>
          <View style={styles.monthHeader}><Text style={styles.monthTitle}>{month.title}</Text><View style={styles.monthCount}><Text style={styles.monthCountText}>{month.entries.length}</Text></View></View>
          {month.entries.map((log, index) => (
            <Pressable key={log.id} accessibilityRole="button" accessibilityLabel={`Edit check-in from ${displayDate(log.date, { month: 'long', day: 'numeric', year: 'numeric' })}`} onPress={() => router.push(`/checkin/edit/${log.id}`)} style={[styles.recordRow, index === month.entries.length - 1 && styles.recordLast]}>
              <View style={styles.recordDate}><View style={[styles.recordDot, { backgroundColor: accent }]} /><Text style={styles.recordDay}>{displayDate(log.date, { month: 'short', day: 'numeric' })}</Text></View>
              <Text style={styles.recordTime}>{new Date(log.completed_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
            </Pressable>
          ))}
        </View>
      ))}

      <View style={styles.actions}><Pressable onPress={() => router.push(`/habit/edit/${habit.id}`)} style={styles.actionButton}><Feather name="edit-2" size={16} color="#eee" /><Text style={styles.actionText}>Edit habit</Text></Pressable><Pressable onPress={() => Alert.alert('Delete habit?', 'This also removes its check-in history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await deleteHabit(habit.id); router.back(); } }])} style={styles.actionButton}><Feather name="trash-2" size={16} color="#ff6577" /><Text style={[styles.actionText, { color: '#ff6577' }]}>Delete</Text></Pressable></View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG }, content: { paddingHorizontal: 18, gap: 19 }, center: { flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center', gap: 12 }, stateTitle: { color: '#fff', fontSize: 19, fontWeight: '600' }, stateText: { color: MUTED, fontSize: 14, textAlign: 'center' }, retry: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 22, backgroundColor: CARD }, retryText: { color: '#fff', fontWeight: '600' },
  header: { minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 2 }, headerButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#202022', alignItems: 'center', justifyContent: 'center' }, titleBlock: { flex: 1, alignItems: 'center', gap: 4 }, titleLine: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 }, title: { color: '#f6f6f6', fontSize: 19, fontWeight: '500', flexShrink: 1 }, subtitle: { color: MUTED, fontSize: 14 },
  heatCard: { padding: 16, paddingTop: 18, paddingBottom: 13, borderRadius: 30, borderWidth: 1, gap: 14 }, heatGrid: { flexDirection: 'row', gap: 10 }, weekdayColumn: { justifyContent: 'space-between', paddingVertical: 1, width: 14 }, weekday: { color: '#d5cbd0', fontSize: 11, height: 13, textAlign: 'center' }, weeksGrid: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 3 }, weekColumn: { flex: 1, justifyContent: 'space-between', gap: 4 }, heatCell: { width: '100%', aspectRatio: 1, borderRadius: 3 }, rangeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }, rangeButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#27161d', alignItems: 'center', justifyContent: 'center' }, rangeText: { color: '#f1e8ec', fontSize: 12, flex: 1, textAlign: 'center' }, disabled: { opacity: 0.35 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, metricCard: { width: '48%', flexGrow: 1, flexBasis: '46%', minHeight: 153, padding: 15, borderRadius: 28, backgroundColor: CARD, justifyContent: 'space-between', gap: 7, borderWidth: StyleSheet.hairlineWidth, borderColor: '#232323' }, metricTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 }, metricLabel: { color: '#f2f2f2', fontSize: 13, flexShrink: 1 }, metricValue: { fontWeight: '600', letterSpacing: -1, fontVariant: ['tabular-nums'] }, metricFoot: { color: MUTED, fontSize: 12 }, progressTrack: { height: 6, width: '100%', borderRadius: 4, backgroundColor: '#353535', overflow: 'hidden', marginTop: 2 }, progressFill: { height: '100%', borderRadius: 4 },
  recordsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }, recordsTitle: { color: '#fafafa', fontSize: 25, fontWeight: '600' }, recordsTotal: { color: '#111', backgroundColor: '#f1f1f1', minWidth: 31, height: 28, paddingHorizontal: 9, textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', borderRadius: 15, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] }, monthSection: { gap: 7 }, monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, paddingVertical: 3 }, monthTitle: { color: '#888', fontSize: 17 }, monthCount: { minWidth: 28, height: 25, paddingHorizontal: 8, borderRadius: 14, backgroundColor: '#f1f1f1', alignItems: 'center', justifyContent: 'center' }, monthCountText: { color: '#111', fontSize: 12, fontWeight: '600' }, recordRow: { minHeight: 57, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: CARD, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#292929' }, recordLast: { borderBottomWidth: 0, borderBottomLeftRadius: 17, borderBottomRightRadius: 17 }, recordDate: { flexDirection: 'row', alignItems: 'center', gap: 11 }, recordDot: { width: 7, height: 7, borderRadius: 4 }, recordDay: { color: '#f0f0f0', fontSize: 15 }, recordTime: { color: MUTED, fontSize: 14, fontVariant: ['tabular-nums'] }, emptyRecords: { padding: 20, gap: 6, backgroundColor: CARD, borderRadius: 20 }, emptyTitle: { color: '#eee', fontSize: 16, fontWeight: '600' }, emptyText: { color: MUTED, fontSize: 13, lineHeight: 19 }, actions: { flexDirection: 'row', gap: 10, paddingTop: 3 }, actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, flex: 1, padding: 13, backgroundColor: CARD, borderRadius: 16 }, actionText: { color: '#eee', fontSize: 13, fontWeight: '500' },
});
