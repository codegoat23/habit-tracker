import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Habit, CheckIn, listHabits, listCheckInsBetween } from '@/db/habits';

type Period = 'Week' | 'Month';
type DateRange = { offset: number; start: Date; end: Date; key: string; label: string };
type DailyPoint = { date: Date; key: string; count: number; score: number };
const COLORS = { background: '#000000', card: '#141414', border: '#222222', muted: '#858585', green: '#45DE79', cyan: '#28C8E5', amber: '#F5D84B', orange: '#FF8B35' };
const DAY_MS = 86400000;

function dayKey(day: Date) {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}
function localDay(day: Date) { return new Date(day.getFullYear(), day.getMonth(), day.getDate()); }
function mondayOf(day: Date) {
  const date = localDay(day);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}
function makeRange(period: Period, offset: number): DateRange {
  const now = new Date();
  let start: Date;
  let end: Date;
  if (period === 'Week') {
    start = mondayOf(now);
    start.setDate(start.getDate() + offset * 7);
    end = new Date(start);
    end.setDate(end.getDate() + 6);
  } else {
    start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  }
  const monthShort = start.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
  const label = period === 'Week'
    ? `${monthShort} ${start.getDate()}–${end.getDate()}`
    : `${monthShort} ${start.getFullYear()}`;
  return { offset, start, end, key: `${period}:${offset}`, label };
}
function shiftRange(range: DateRange, period: Period, amount: number) {
  return makeRange(period, range.offset + amount);
}
function interpolationColor(value: number) {
  const stops = [COLORS.green, COLORS.cyan, COLORS.amber, COLORS.orange];
  const position = Math.max(0, Math.min(1, value / 10)) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(position));
  const mix = position - index;
  const from = stops[index].slice(1).match(/.{2}/g)!.map((part) => parseInt(part, 16));
  const to = stops[index + 1].slice(1).match(/.{2}/g)!.map((part) => parseInt(part, 16));
  return `#${from.map((channel, channelIndex) => Math.round(channel + (to[channelIndex] - channel) * mix).toString(16).padStart(2, '0')).join('')}`;
}
function formattedDate(date: Date, options: Intl.DateTimeFormatOptions) { return date.toLocaleDateString(undefined, options); }
function periodLength(range: DateRange) { return Math.round((range.end.getTime() - range.start.getTime()) / DAY_MS) + 1; }
function elapsedDays(range: DateRange) {
  const today = localDay(new Date());
  if (range.start > today) return 0;
  return Math.min(periodLength(range), Math.round((Math.min(today.getTime(), range.end.getTime()) - range.start.getTime()) / DAY_MS) + 1);
}

export default function Analysis() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [period, setPeriod] = useState<Period>('Week');
  const [selectedOffset, setSelectedOffset] = useState(0);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [previousLogs, setPreviousLogs] = useState<CheckIn[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const rangeStripRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const range = useMemo(() => makeRange(period, selectedOffset), [period, selectedOffset]);
  const previousRange = useMemo(() => shiftRange(range, period, -1), [range, period]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const comparisonEnd = new Date(previousRange.start);
      if (range.offset === 0) comparisonEnd.setDate(comparisonEnd.getDate() + Math.max(0, elapsedDays(range) - 1));
      else comparisonEnd.setTime(previousRange.end.getTime());
      const [activeHabits, selectedLogs, priorLogs] = await Promise.all([
        listHabits(),
        listCheckInsBetween(dayKey(range.start), dayKey(range.end)),
        listCheckInsBetween(dayKey(previousRange.start), dayKey(comparisonEnd)),
      ]);
      setHabits(activeHabits);
      setLogs(selectedLogs);
      setPreviousLogs(priorLogs);
      setSelectedDay(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [range, previousRange]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const stats = useMemo(() => {
    const activeDays = elapsedDays(range);
    const previousDays = range.offset === 0 ? elapsedDays(range) : periodLength(previousRange);
    const average = activeDays ? logs.length / activeDays : 0;
    const previousAverage = previousDays ? previousLogs.length / previousDays : 0;
    const averageRate = habits.length ? (logs.length / Math.max(1, activeDays * habits.length)) * 10 : 0;
    const lastAverageRate = habits.length ? (previousLogs.length / Math.max(1, previousDays * habits.length)) * 10 : 0;
    const dateMap = new Map<string, number>();
    for (const log of logs) dateMap.set(log.date, (dateMap.get(log.date) ?? 0) + 1);
    const points: DailyPoint[] = Array.from({ length: activeDays }, (_, index) => {
      const date = new Date(range.start);
      date.setDate(date.getDate() + index);
      const key = dayKey(date);
      const count = dateMap.get(key) ?? 0;
      return { date, key, count, score: habits.length ? Math.min(10, (count / habits.length) * 10) : 0 };
    });
    const dailyAverage = points.length ? points.reduce((total, point) => total + point.score, 0) / points.length : 0;
    return {
      average: Number.isFinite(average) ? average : 0,
      previousAverage: Number.isFinite(previousAverage) ? previousAverage : 0,
      averageRate: Number.isFinite(dailyAverage) ? dailyAverage : 0,
      lastAverageRate: Number.isFinite(lastAverageRate) ? lastAverageRate : 0,
      total: logs.length,
      previousTotal: previousLogs.length,
      points,
    };
  }, [logs, previousLogs, habits.length, range, previousRange]);

  const ranges = useMemo(() => Array.from({ length: 12 }, (_, index) => makeRange(period, index - 11)), [period]);
  const plotWidth = Math.max(250, screenWidth - 78);
  const plotHeight = 196;
  const points = stats.points.map((point, index) => ({
    ...point,
    x: stats.points.length <= 1 ? plotWidth / 2 : (index / (stats.points.length - 1)) * plotWidth,
    y: plotHeight - (point.score / 10) * (plotHeight - 4) - 2,
  }));
  const linePath = useMemo(() => {
    if (points.length < 2) return '';
    const coordinate = (index: number) => points[Math.max(0, Math.min(points.length - 1, index))];
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let index = 0; index < points.length - 1; index += 1) {
      const p0 = coordinate(index - 1); const p1 = coordinate(index); const p2 = coordinate(index + 1); const p3 = coordinate(index + 2);
      const c1x = p1.x + (p2.x - p0.x) / 6;
      const c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6;
      const c2y = p2.y - (p3.y - p1.y) / 6;
      path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  }, [points]);

  const activePoint = points.find((point) => point.key === selectedDay);
  const changePeriod = (next: Period) => { setPeriod(next); setSelectedOffset(0); };
  const changeRange = (offset: number) => { setSelectedOffset(offset); setSelectedDay(null); };
  const currentAverageTrend = stats.averageRate - stats.lastAverageRate;
  const logTrend = stats.total - stats.previousTotal;

  return (
    <View style={styles.root}>
      <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom + 110, 126) }]}>
        <View style={styles.header}>
          <View style={styles.headerSide} />
          <Text style={styles.pageTitle}>Analyze</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Timeframe ${period}. Tap to switch.`} onPress={() => changePeriod(period === 'Week' ? 'Month' : 'Week')} style={styles.periodPill}>
            <Text style={styles.periodText}>{period}</Text><Feather name="chevron-down" size={16} color="#f5f5f5" />
          </Pressable>
        </View>

        <ScrollView ref={rangeStripRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rangeStrip} onContentSizeChange={() => rangeStripRef.current?.scrollToEnd({ animated: false })}>
          {ranges.map((item) => (
            <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: item.offset === selectedOffset }} onPress={() => changeRange(item.offset)} style={[styles.rangePill, item.offset === selectedOffset && styles.rangePillActive]}>
              <Text style={[styles.rangePillText, item.offset === selectedOffset && styles.rangePillTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>Completion rate over time</Text>
          <View style={styles.chartWrap}>
            <View style={styles.yAxis}>{[10, 8, 6, 4, 2, 0].map((value) => <Text key={value} style={styles.axisLabel}>{value}</Text>)}</View>
            <View style={[styles.plot, { width: plotWidth, height: plotHeight }]}>
              {[0, 2, 4, 6, 8, 10].map((value) => <View key={value} style={[styles.gridLine, { top: plotHeight - (value / 10) * (plotHeight - 4) - 2 }]} />)}
              {points.length > 1 && <Svg width={plotWidth} height={plotHeight} style={styles.svgChart}>
                <Defs><LinearGradient id="completion-gradient" x1="0%" y1="0%" x2="100%" y2="0%"><Stop offset="0%" stopColor={COLORS.green} /><Stop offset="38%" stopColor={COLORS.cyan} /><Stop offset="70%" stopColor={COLORS.amber} /><Stop offset="100%" stopColor={COLORS.orange} /></LinearGradient></Defs>
                <Path d={linePath} fill="none" stroke={COLORS.green} strokeOpacity={0.16} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
                <Path d={linePath} fill="none" stroke="url(#completion-gradient)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                {points.map((point) => <Circle key={point.key} cx={point.x} cy={point.y} r={5.5} fill="#101010" stroke={interpolationColor(point.score)} strokeWidth={2.5} />)}
              </Svg>}
              {points.map((point) => (
                <Pressable key={point.key} accessibilityRole="button" accessibilityLabel={`${formattedDate(point.date, { weekday: 'long', month: 'short', day: 'numeric' })}: ${point.count} check-ins`} onPress={() => setSelectedDay(selectedDay === point.key ? null : point.key)} style={[styles.pointHit, { left: point.x - 11, top: point.y - 11 }]}>
                  <View style={[styles.pointOuter, { borderColor: interpolationColor(point.score), shadowColor: interpolationColor(point.score) }]}><View style={styles.pointInner} /></View>
                </Pressable>
              ))}
            </View>
          </View>
          {activePoint ? <View style={styles.tooltip}><Text style={styles.tooltipDate}>{formattedDate(activePoint.date, { weekday: 'short', month: 'short', day: 'numeric' })}</Text><Text style={styles.tooltipValue}>{activePoint.count} {activePoint.count === 1 ? 'check-in' : 'check-ins'} · {activePoint.score.toFixed(1)} / 10</Text></View> : null}
          <View style={styles.xLabels}>
            {(points.length > 2 ? [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]] : points).map((point, index) => <Text key={`${point.key}-${index}`} style={styles.axisLabel}>{formattedDate(point.date, { month: 'short', day: 'numeric' })}</Text>)}
          </View>
        </View>

        {loading ? <View style={styles.loading}><ActivityIndicator color={COLORS.green} /><Text style={styles.mutedText}>Loading your activity…</Text></View> : error ? (
          <View style={styles.errorCard}><Text style={styles.errorTitle}>Couldn’t load analysis</Text><Text style={styles.mutedText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        ) : (
          <>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={styles.statHeading}><MaterialCommunityIcons name="chart-line" size={17} color="#ededed" /><Text style={styles.statLabel}>Average Rate</Text></View>
                <View style={styles.statValueRow}><Text style={[styles.statValue, { color: COLORS.green }]}>{stats.averageRate.toFixed(1)}</Text><Feather name={currentAverageTrend >= 0 ? 'trending-up' : 'trending-down'} size={21} color={currentAverageTrend >= 0 ? COLORS.green : COLORS.orange} /></View>
                <Text style={styles.statFooter}>Last period: <Text style={styles.statFooterValue}>{stats.lastAverageRate.toFixed(1)}</Text></Text>
              </View>
              <View style={styles.statCard}>
                <View style={styles.statHeading}><Feather name="check-square" size={16} color="#ededed" /><Text style={styles.statLabel}>Total Logs</Text></View>
                <View style={styles.statValueRow}><Text style={styles.statValue}>{stats.total}</Text><Feather name={logTrend >= 0 ? 'trending-up' : 'trending-down'} size={21} color={logTrend >= 0 ? COLORS.green : COLORS.orange} /></View>
                <Text style={styles.statFooter}>Last period: <Text style={styles.statFooterValue}>{stats.previousTotal}</Text></Text>
              </View>
            </View>

            <View style={styles.breakdownSection}>
              <Text style={styles.sectionTitle}>What you did</Text>
              {habits.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No habits yet</Text><Text style={styles.mutedText}>Add a habit and its check-ins will appear here.</Text></View> : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.habitStrip}>
                  {habits.map((habit) => {
                    const habitLogs = logs.filter((log) => log.habit_id === habit.id);
                    return <View key={habit.id} style={styles.habitTile}>
                      <Text numberOfLines={1} style={styles.habitName}>{habit.title}</Text>
                      <View style={styles.dotsRow}>{habitLogs.length ? habitLogs.map((log, index) => <View key={log.id} style={[styles.logDot, { backgroundColor: habit.color, opacity: 0.72 + ((index % 3) * 0.14), shadowColor: habit.color }]} />) : <Text style={styles.noLogs}>No check-ins</Text>}</View>
                      <Text style={styles.habitCount}>{habitLogs.length} {habitLogs.length === 1 ? 'log' : 'logs'}</Text>
                    </View>;
                  })}
                </ScrollView>
              )}
            </View>
          </>
        )}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Add habit" onPress={() => router.push('/habit/new')} style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}>
        <Feather name="plus" size={27} color="#111" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background }, content: { paddingHorizontal: 20, gap: 21 },
  header: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, headerSide: { width: 80 }, pageTitle: { color: '#fff', fontSize: 28, fontWeight: '700', position: 'absolute', left: 0, right: 0, textAlign: 'center' }, periodPill: { zIndex: 1, minWidth: 94, height: 40, borderRadius: 21, backgroundColor: '#1c1c1c', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, periodText: { color: '#fff', fontSize: 15, fontWeight: '500' },
  rangeStrip: { gap: 8, paddingRight: 20 }, rangePill: { height: 37, minWidth: 96, paddingHorizontal: 13, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121212' }, rangePillActive: { backgroundColor: '#262626', borderWidth: 1, borderColor: '#444' }, rangePillText: { color: '#666', fontSize: 12, fontWeight: '500' }, rangePillTextActive: { color: '#fff' },
  chartSection: { gap: 15, marginTop: 4 }, sectionTitle: { color: '#f3f3f3', fontSize: 20, fontWeight: '600' }, chartWrap: { flexDirection: 'row', gap: 8 }, yAxis: { width: 23, height: 196, justifyContent: 'space-between', alignItems: 'flex-end', paddingVertical: 0 }, axisLabel: { color: '#777', fontSize: 11, fontVariant: ['tabular-nums'] }, plot: { position: 'relative', overflow: 'visible' }, gridLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: '#262626' }, svgChart: { position: 'absolute', left: 0, top: 0 }, pointHit: { position: 'absolute', width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }, pointOuter: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 10px currentColor' }, pointInner: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#f6f6f6' }, xLabels: { marginLeft: 31, flexDirection: 'row', justifyContent: 'space-between' }, tooltip: { marginLeft: 31, marginTop: -7, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 11, alignSelf: 'flex-start', backgroundColor: '#1d1d1d', flexDirection: 'row', gap: 10 }, tooltipDate: { color: '#fff', fontSize: 12, fontWeight: '600' }, tooltipValue: { color: '#aaa', fontSize: 12 },
  statsGrid: { flexDirection: 'row', gap: 12 }, statCard: { flex: 1, minHeight: 167, padding: 16, borderRadius: 27, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, justifyContent: 'space-between' }, statHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, statLabel: { color: '#c7c7c7', fontSize: 13, flexShrink: 1 }, statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, statValue: { color: '#f5f5f5', fontSize: 42, fontWeight: '700', letterSpacing: -1.5, fontVariant: ['tabular-nums'] }, statFooter: { color: '#888', fontSize: 12 }, statFooterValue: { color: '#e4e4e4' },
  breakdownSection: { gap: 13, marginTop: 4 }, habitStrip: { gap: 13, paddingRight: 20 }, habitTile: { minWidth: 120, maxWidth: 190, minHeight: 86, paddingVertical: 11, paddingHorizontal: 12, gap: 9, borderRadius: 17, backgroundColor: '#0b0b0b', borderWidth: 1, borderColor: '#1d1d1d' }, habitName: { color: '#9d9d9d', fontSize: 14, fontWeight: '500' }, dotsRow: { minHeight: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' }, logDot: { width: 9, height: 9, borderRadius: 5, boxShadow: '0 0 7px currentColor' }, noLogs: { color: '#666', fontSize: 10 }, habitCount: { color: '#696969', fontSize: 10 },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }, errorCard: { padding: 18, gap: 9, borderRadius: 20, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }, errorTitle: { color: '#fff', fontSize: 16, fontWeight: '600' }, mutedText: { color: COLORS.muted, fontSize: 13, lineHeight: 19 }, retry: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 17, backgroundColor: '#262626' }, retryText: { color: '#fff', fontWeight: '600' }, emptyCard: { padding: 17, gap: 5, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }, emptyTitle: { color: '#eee', fontWeight: '600', fontSize: 15 }, addButton: { position: 'absolute', right: 20, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', boxShadow: '0 4px 17px rgba(255,255,255,0.2)' },
});