import { CheckIn, Habit, listCheckInsBetween, listHabits, onDatabaseMutation } from '@/db/habits';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { getDailyCompletionContribution } from '@/utils/habit-progress';
import { haptics } from '@/utils/haptics';
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

type Period = 'Week' | 'Month';
const PERIODS: Period[] = ['Week', 'Month'];
type DateRange = { offset: number; start: Date; end: Date; key: string; label: string };
type DailyPoint = { date: Date; key: string; count: number; score: number };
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
function interpolationColor(value: number, stops: readonly [string, string, string, string]) {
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
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const chartStops = useMemo(
    () => [palette.chartGreen, palette.chartCyan, palette.chartAmber, palette.chartOrange] as const,
    [palette],
  );

  const [period, setPeriod] = useState<Period>('Week');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState({ top: 0, right: 20 });
  const [selectedOffset, setSelectedOffset] = useState(0);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [previousLogs, setPreviousLogs] = useState<CheckIn[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const periodButtonRef = useRef<React.ComponentRef<typeof View>>(null);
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

  useEffect(() => {
    return onDatabaseMutation((source) => {
      if (source === 'sync' || source === 'reset') {
        void load();
      }
    });
  }, [load]);

  const stats = useMemo(() => {
    const activeDays = elapsedDays(range);
    const previousDays = range.offset === 0 ? elapsedDays(range) : periodLength(previousRange);
    const average = activeDays ? logs.length / activeDays : 0;
    const previousAverage = previousDays ? previousLogs.length / previousDays : 0;

    const scoreForPeriod = (periodLogs: CheckIn[], start: Date, dayCount: number) => {
      const countsByDateAndHabit = new Map<string, Map<string, number>>();
      const totalByDate = new Map<string, number>();
      for (const log of periodLogs) {
        totalByDate.set(log.date, (totalByDate.get(log.date) ?? 0) + 1);
        let habitMap = countsByDateAndHabit.get(log.date);
        if (!habitMap) {
          habitMap = new Map<string, number>();
          countsByDateAndHabit.set(log.date, habitMap);
        }
        habitMap.set(log.habit_id, (habitMap.get(log.habit_id) ?? 0) + 1);
      }

      const dayPoints: DailyPoint[] = Array.from({ length: dayCount }, (_, index) => {
        const date = new Date(start);
        date.setDate(date.getDate() + index);
        const key = dayKey(date);
        const count = totalByDate.get(key) ?? 0;
        const habitMap = countsByDateAndHabit.get(key);
        let completionSum = 0;
        if (habitMap && habits.length) {
          for (const habit of habits) {
            completionSum += getDailyCompletionContribution(habit, habitMap.get(habit.id) ?? 0);
          }
        }
        const score = habits.length ? Math.min(10, (completionSum / habits.length) * 10) : 0;
        return { date, key, count, score };
      });
      const avgScore = dayPoints.length
        ? dayPoints.reduce((total, point) => total + point.score, 0) / dayPoints.length
        : 0;
      return { dayPoints, avgScore };
    };

    const currentSeries = scoreForPeriod(logs, range.start, activeDays);
    const previousSeries = scoreForPeriod(previousLogs, previousRange.start, previousDays);

    return {
      average: Number.isFinite(average) ? average : 0,
      previousAverage: Number.isFinite(previousAverage) ? previousAverage : 0,
      averageRate: Number.isFinite(currentSeries.avgScore) ? currentSeries.avgScore : 0,
      lastAverageRate: Number.isFinite(previousSeries.avgScore) ? previousSeries.avgScore : 0,
      total: logs.length,
      previousTotal: previousLogs.length,
      points: currentSeries.dayPoints,
    };
  }, [logs, previousLogs, habits, range, previousRange]);

  const ranges = useMemo(() => Array.from({ length: 12 }, (_, index) => makeRange(period, index - 11)), [period]);
  const plotWidth = Math.max(250, screenWidth - 78);
  const plotHeight = 240;
  const plotPadTop = 14;
  const plotPadBottom = 18;
  const plotPadX = 12;
  const innerPlotHeight = plotHeight - plotPadTop - plotPadBottom;
  const innerPlotWidth = Math.max(1, plotWidth - plotPadX * 2);
  const yForScore = (score: number) => plotPadTop + (1 - Math.max(0, Math.min(10, score)) / 10) * innerPlotHeight;
  const points = stats.points.map((point, index) => ({
    ...point,
    x: stats.points.length <= 1 ? plotWidth / 2 : plotPadX + (index / (stats.points.length - 1)) * innerPlotWidth,
    y: yForScore(point.score),
  }));
  const linePath = useMemo(() => {
    if (points.length < 2) return '';
    const count = points.length;
    const dx: number[] = [];
    const slopes: number[] = [];
    for (let index = 0; index < count - 1; index += 1) {
      const span = points[index + 1].x - points[index].x;
      dx[index] = span;
      slopes[index] = span !== 0 ? (points[index + 1].y - points[index].y) / span : 0;
    }
    const tangents = new Array<number>(count).fill(0);
    tangents[0] = slopes[0];
    tangents[count - 1] = slopes[count - 2];
    for (let index = 1; index < count - 1; index += 1) {
      tangents[index] = slopes[index - 1] * slopes[index] <= 0 ? 0 : (slopes[index - 1] + slopes[index]) / 2;
    }
    for (let index = 0; index < count - 1; index += 1) {
      const slope = slopes[index];
      if (slope === 0) {
        tangents[index] = 0;
        tangents[index + 1] = 0;
      } else {
        const alpha = tangents[index] / slope;
        const beta = tangents[index + 1] / slope;
        const magnitude = Math.hypot(alpha, beta);
        if (magnitude > 3) {
          const scale = 3 / magnitude;
          tangents[index] = scale * alpha * slope;
          tangents[index + 1] = scale * beta * slope;
        }
      }
    }
    const minY = plotPadTop;
    const maxY = plotHeight - plotPadBottom;
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let index = 0; index < count - 1; index += 1) {
      const p1 = points[index];
      const p2 = points[index + 1];
      const step = dx[index] / 3;
      const c1x = p1.x + step;
      const c1y = Math.max(minY, Math.min(maxY, p1.y + tangents[index] * step));
      const c2x = p2.x - step;
      const c2y = Math.max(minY, Math.min(maxY, p2.y - tangents[index + 1] * step));
      path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  }, [points, plotHeight, plotPadTop, plotPadBottom]);

  const activePoint = points.find((point) => point.key === selectedDay);
  const openPeriodMenu = () => {
    const fallbackTop = insets.top + 60;
    const node = periodButtonRef.current;
    if (!node) {
      setMenuAnchor({ top: fallbackTop, right: 20 });
      setPeriodMenuOpen(true);
      return;
    }
    node.measureInWindow((x, y, width, height) => {
      const hasValidMeasure = Number.isFinite(y) && height > 0;
      setMenuAnchor({
        top: hasValidMeasure ? y + height + 8 : fallbackTop,
        right: hasValidMeasure ? Math.max(12, screenWidth - (x + width)) : 20,
      });
      setPeriodMenuOpen(true);
    });
  };
  const changePeriod = (next: Period) => {
    setPeriodMenuOpen(false);
    if (next === period) return;
    haptics.selection();
    setPeriod(next);
    setSelectedOffset(0);
    setSelectedDay(null);
  };
  const changeRange = (offset: number) => {
    if (offset !== selectedOffset) haptics.selection();
    setSelectedOffset(offset);
    setSelectedDay(null);
  };

  return (
    <View style={styles.root}>
      <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom + 110, 126) }]}>
        <View style={styles.header}>
          <View style={styles.headerSide} />
          <Text style={styles.pageTitle}>Analyze</Text>
          <View ref={periodButtonRef} collapsable={false} style={styles.periodAnchor}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Duration ${period}. Open duration menu.`}
              accessibilityState={{ expanded: periodMenuOpen }}
              onPress={() => (periodMenuOpen ? setPeriodMenuOpen(false) : openPeriodMenu())}
              style={[styles.periodPill, periodMenuOpen && styles.periodPillOpen]}
            >
              <Text style={styles.periodText}>{period}</Text>
              <Feather name={periodMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color={palette.icon} />
            </Pressable>
          </View>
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
            <View style={[styles.yAxis, { height: plotHeight }]}>
              {[10, 8, 6, 4, 2, 0].map((value) => (
                <Text key={value} style={[styles.axisLabel, styles.yAxisTick, { top: yForScore(value) - 7 }]}>{value}</Text>
              ))}
            </View>
            <View style={[styles.plot, { width: plotWidth, height: plotHeight }]}>
              {[0, 2, 4, 6, 8, 10].map((value) => (
                <View key={value} style={[styles.gridLine, value === 0 && styles.gridLineBase, { top: yForScore(value) }]} />
              ))}
              {points.length > 1 && <Svg width={plotWidth} height={plotHeight} style={styles.svgChart}>
                <Defs><LinearGradient id="completion-gradient" gradientUnits="userSpaceOnUse" x1={plotPadX} y1={0} x2={plotWidth - plotPadX} y2={0}><Stop offset="0%" stopColor={palette.chartGreen} /><Stop offset="38%" stopColor={palette.chartCyan} /><Stop offset="70%" stopColor={palette.chartAmber} /><Stop offset="100%" stopColor={palette.chartOrange} /></LinearGradient></Defs>
                <Path d={linePath} fill="none" stroke="url(#completion-gradient)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                {points.map((point) => <Circle key={point.key} cx={point.x} cy={point.y} r={5.5} fill={palette.chartPointBg} stroke={interpolationColor(point.score, chartStops)} strokeWidth={2.5} />)}
              </Svg>}
              {points.map((point) => (
                <Pressable
                  key={point.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${formattedDate(point.date, { weekday: 'long', month: 'short', day: 'numeric' })}: ${point.count} check-ins`}
                  onPress={() => {
                    haptics.selection();
                    setSelectedDay(selectedDay === point.key ? null : point.key);
                  }}
                  style={[styles.pointHit, { left: point.x - 11, top: point.y - 11 }]}
                >
                  <View style={[styles.pointOuter, { borderColor: interpolationColor(point.score, chartStops) }]}><View style={styles.pointInner} /></View>
                </Pressable>
              ))}
            </View>
          </View>
          {activePoint ? <View style={styles.tooltip}><Text style={styles.tooltipDate}>{formattedDate(activePoint.date, { weekday: 'short', month: 'short', day: 'numeric' })}</Text><Text style={styles.tooltipValue}>{activePoint.count} {activePoint.count === 1 ? 'check-in' : 'check-ins'} · {activePoint.score.toFixed(1)} / 10</Text></View> : null}
          <View style={[styles.xLabels, { paddingHorizontal: plotPadX }]}>
            {(points.length > 2 ? [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]] : points).map((point, index) => <Text key={`${point.key}-${index}`} style={styles.axisLabel}>{formattedDate(point.date, { month: 'short', day: 'numeric' })}</Text>)}
          </View>
        </View>

        {loading ? <View style={styles.loading}><ActivityIndicator color={palette.chartGreen} /><Text style={styles.mutedText}>Loading your activity…</Text></View> : error ? (
          <View style={styles.errorCard}><Text style={styles.errorTitle}>Couldn’t load analysis</Text><Text style={styles.mutedText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        ) : (
          <>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={styles.statHeading}><Feather name="trending-up" size={17} color={palette.icon} /><Text style={styles.statLabel} numberOfLines={1}>Average Rate</Text></View>
                <Text style={[styles.statValue, { color: palette.chartGreen }]} numberOfLines={1} adjustsFontSizeToFit>{stats.averageRate.toFixed(1)}</Text>
                <Text style={styles.statFooter} numberOfLines={1}>Last period: <Text style={styles.statFooterValue}>{stats.lastAverageRate.toFixed(1)}</Text></Text>
              </View>
              <View style={styles.statCard}>
                <View style={styles.statHeading}><Feather name="check-square" size={16} color={palette.icon} /><Text style={styles.statLabel} numberOfLines={1}>Total Logs</Text></View>
                <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{stats.total}</Text>
                <Text style={styles.statFooter} numberOfLines={1}>Last period: <Text style={styles.statFooterValue}>{stats.previousTotal}</Text></Text>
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add habit"
        onPress={() => {
          haptics.light();
          router.push('/habit/new');
        }}
        style={[styles.addButton, { bottom: Math.max(insets.bottom, 12) + 76 }]}
      >
        <Feather name="plus" size={27} color={palette.fabIcon} />
      </Pressable>
      <Modal visible={periodMenuOpen} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setPeriodMenuOpen(false)}>
        <View style={styles.dropdownBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close duration menu" onPress={() => setPeriodMenuOpen(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.dropdownMenu, { top: menuAnchor.top, right: menuAnchor.right }]}>
            {PERIODS.map((option) => {
              const selected = option === period;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={option}
                  accessibilityState={{ selected }}
                  onPress={() => changePeriod(option)}
                  style={({ pressed }) => [styles.dropdownItem, selected && styles.dropdownItemActive, pressed && styles.dropdownItemPressed]}
                >
                  <Text style={[styles.dropdownItemText, selected && styles.dropdownItemTextActive]}>{option}</Text>
                  {selected ? <View style={styles.dropdownDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: palette.bg },
    content: { paddingHorizontal: 20, gap: 21 },
    header: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerSide: { width: 80 },
    pageTitle: { color: palette.text, fontSize: 28, fontFamily: fonts.bold, position: 'absolute', left: 0, right: 0, textAlign: 'center' },
    periodAnchor: { zIndex: 1 },
    periodPill: {
      minWidth: 94,
      height: 40,
      borderRadius: 21,
      backgroundColor: palette.pillBg,
      borderWidth: 1,
      borderColor: palette.borderCard,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    periodPillOpen: { backgroundColor: palette.cardSelected, borderColor: palette.borderStrong },
    periodText: { color: palette.text, fontSize: 15, fontFamily: fonts.medium },
    dropdownBackdrop: { flex: 1 },
    dropdownMenu: {
      position: 'absolute',
      minWidth: 142,
      padding: 6,
      gap: 4,
      borderRadius: 16,
      backgroundColor: palette.menuBg,
      borderWidth: 1,
      borderColor: palette.menuBorder,
      boxShadow: palette.menuShadow,
      elevation: 12,
    },
    dropdownItem: { height: 40, paddingHorizontal: 12, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    dropdownItemActive: { backgroundColor: palette.cardSelected },
    dropdownItemPressed: { opacity: 0.78 },
    dropdownItemText: { color: palette.textSecondary, fontSize: 15, fontFamily: fonts.medium },
    dropdownItemTextActive: { color: palette.text, fontFamily: fonts.semibold },
    dropdownDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: palette.noteDotNeutral },
    rangeStrip: { gap: 8, paddingRight: 20 },
    rangePill: { height: 37, minWidth: 96, paddingHorizontal: 13, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.pillSoftBg },
    rangePillActive: { backgroundColor: palette.pillActiveBg, borderWidth: 1, borderColor: palette.pillActiveBorder },
    rangePillText: { color: palette.pillInactiveText, fontSize: 12, fontFamily: fonts.medium },
    rangePillTextActive: { color: palette.pillActiveText },
    chartSection: { gap: 16, marginTop: 6, marginBottom: 4 },
    sectionTitle: { color: palette.textPrimary, fontSize: 20, fontFamily: fonts.semibold },
    chartWrap: { flexDirection: 'row', gap: 8 },
    yAxis: { width: 23, position: 'relative' },
    yAxisTick: { position: 'absolute', right: 0 },
    axisLabel: { color: palette.textMuted, fontSize: 11, fontFamily: fonts.regular, fontVariant: ['tabular-nums'] },
    plot: { position: 'relative', overflow: 'visible' },
    gridLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: palette.chartGrid },
    gridLineBase: { backgroundColor: palette.chartGridBase },
    svgChart: { position: 'absolute', left: 0, top: 0 },
    pointHit: { position: 'absolute', width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
    pointOuter: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, backgroundColor: palette.chartPointBg, alignItems: 'center', justifyContent: 'center' },
    pointInner: { width: 5, height: 5, borderRadius: 3, backgroundColor: palette.chartPointInner },
    xLabels: { marginLeft: 31, marginTop: -2, flexDirection: 'row', justifyContent: 'space-between' },
    tooltip: {
      marginLeft: 31,
      marginTop: -4,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 11,
      alignSelf: 'flex-start',
      backgroundColor: palette.tooltipBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      flexDirection: 'row',
      gap: 10,
    },
    tooltipDate: { color: palette.text, fontSize: 12, fontFamily: fonts.semibold },
    tooltipValue: { color: palette.textMuted, fontSize: 12, fontFamily: fonts.regular },
    statsGrid: { flexDirection: 'row', gap: 12 },
    statCard: {
      flex: 1,
      minHeight: 186,
      padding: 18,
      borderRadius: 28,
      backgroundColor: palette.statCardBg,
      backgroundImage: palette.statCardGradient,
      overflow: 'hidden',
      justifyContent: 'space-between',
      gap: 7,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.statCardBorder,
    },
    statHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    statLabel: { color: palette.textPrimary, fontSize: 13, fontFamily: fonts.regular, flexShrink: 1 },
    statValue: { color: palette.textPrimary, fontSize: 48, fontFamily: fonts.statNumber, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
    statFooter: { color: palette.textMuted, fontSize: 12, fontFamily: fonts.regular },
    statFooterValue: { color: palette.text, fontFamily: fonts.regular },
    breakdownSection: { gap: 13, marginTop: 4 },
    habitStrip: { gap: 13, paddingRight: 20 },
    habitTile: {
      minWidth: 120,
      maxWidth: 190,
      minHeight: 86,
      paddingVertical: 11,
      paddingHorizontal: 12,
      gap: 9,
      borderRadius: 17,
      backgroundColor: palette.habitTileBg,
      borderWidth: 1,
      borderColor: palette.habitTileBorder,
    },
    habitName: { color: palette.textSecondary, fontSize: 14, fontFamily: fonts.medium },
    dotsRow: { minHeight: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
    logDot: { width: 9, height: 9, borderRadius: 5, boxShadow: '0 0 7px currentColor' },
    noLogs: { color: palette.textSubtle, fontSize: 10, fontFamily: fonts.regular },
    habitCount: { color: palette.textMuted, fontSize: 10, fontFamily: fonts.regular },
    loading: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
    errorCard: { padding: 18, gap: 9, borderRadius: 20, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
    errorTitle: { color: palette.text, fontSize: 16, fontFamily: fonts.semibold },
    mutedText: { color: palette.textMuted, fontSize: 13, lineHeight: 19, fontFamily: fonts.regular },
    retry: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 17, backgroundColor: palette.retryBg },
    retryText: { color: palette.retryText, fontFamily: fonts.semibold },
    emptyCard: { padding: 17, gap: 5, borderRadius: 18, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
    emptyTitle: { color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: 15 },
    addButton: {
      position: 'absolute',
      right: 20,
      width: 58,
      height: 58,
      borderRadius: 29,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.fabBg,
      boxShadow: palette.fabShadow,
    },
  });
}
