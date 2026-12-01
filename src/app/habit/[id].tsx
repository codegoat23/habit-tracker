import { CheckIn, Habit, getHabit, getSetting, listCheckIns, onDatabaseMutation } from '@/db/habits';
import {
  getReadableAccent,
  getTintedCardStyle,
  type AppThemePalette,
} from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import {
  buildHeatmapIntensity,
  computeHabitStreak,
  dateKey,
  formatHabitFrequency,
  getHabitTarget,
  getPeriodProgress,
  startOfWeek,
} from '@/utils/habit-progress';
import { haptics } from '@/utils/haptics';
import { formatHabitReminderSummary, type WeekStartDay } from '@/utils/notifications';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, SectionList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

const weeksInView = 20;

const monthYearFormatter = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const shortDateYearFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const longDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

type FormattedCheckIn = CheckIn & { shortDate: string; longDate: string; timeLabel: string };
type MonthlyLogSection = { key: string; title: string; data: FormattedCheckIn[] };

function initialsIcon(title: string): keyof typeof Ionicons.glyphMap {
  const name = title.toLowerCase();
  if (/journal|read|book|write/.test(name)) return 'book-outline';
  if (/run|walk|exercise|workout|fitness/.test(name)) return 'walk-outline';
  if (/water|drink|hydr/.test(name)) return 'water-outline';
  if (/meditat|breathe|mindful/.test(name)) return 'leaf-outline';
  if (/sleep|bed/.test(name)) return 'moon-outline';
  if (/study|learn|course/.test(name)) return 'school-outline';
  return 'sparkles-outline';
}
function formatDate(value: string, formatter: Intl.DateTimeFormat) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : formatter.format(parsed);
}

export default function HabitDetail() {
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [habit, setHabit] = useState<Habit | null>(null);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [weekStart, setWeekStart] = useState<WeekStartDay>('Monday');
  const [monthOffset, setMonthOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadedIdRef = useRef<string | null>(null);
  const hasEnteredRef = useRef(false);
  const closingRef = useRef(false);
  const translateX = useSharedValue(screenWidth);

  useEffect(() => {
    if (hasEnteredRef.current) return;
    hasEnteredRef.current = true;
    translateX.value = withTiming(0, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [translateX]);

  const navigateBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/habits');
    }
  }, []);

  const finishSwipeDismiss = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    haptics.light();
    navigateBack();
  }, [navigateBack]);

  const closeDetail = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    translateX.value = withTiming(
      -screenWidth,
      { duration: 240, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) {
          scheduleOnRN(navigateBack);
        }
      },
    );
  }, [navigateBack, screenWidth, translateX]);

  const swipeBackGesture = usePanGesture({
    activeOffsetX: -24,
    failOffsetY: [-18, 18],
    onUpdate: (event) => {
      'worklet';
      translateX.value = Math.min(0, event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      const shouldDismiss =
        !event.canceled &&
        (event.translationX < -Math.min(96, screenWidth * 0.25) || event.velocityX < -550);
      if (shouldDismiss) {
        translateX.value = withTiming(
          -screenWidth,
          { duration: 200, easing: Easing.out(Easing.cubic) },
          (finished) => {
            if (finished) {
              scheduleOnRN(finishSwipeDismiss);
            }
          },
        );
      } else {
        translateX.value = withSpring(0, { damping: 24, stiffness: 280 });
      }
    },
  });

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => {
    const progress = screenWidth > 0 ? Math.max(0, 1 - Math.abs(translateX.value) / screenWidth) : 1;
    return {
      opacity: progress * 0.45,
    };
  });

  const load = useCallback(async (isActive?: () => boolean) => {
    if (!id) {
      loadedIdRef.current = null;
      setHabit(null);
      setLogs([]);
      setError('');
      setLoading(false);
      return;
    }
    if (loadedIdRef.current !== id) setLoading(true);
    setError('');
    try {
      const [stored, checkIns, storedWeekStart] = await Promise.all([
        getHabit(id),
        listCheckIns(id),
        getSetting('weekStart', 'Monday'),
      ]);
      if (isActive && !isActive()) return;
      setWeekStart(storedWeekStart === 'Sunday' ? 'Sunday' : 'Monday');
      if (!stored && loadedIdRef.current === id) {
        closeDetail();
        return;
      }
      loadedIdRef.current = id;
      if (stored) {
        const normalized = getHabitTarget(stored);
        setHabit({
          ...stored,
          target_count: normalized.count,
          target_period: normalized.period,
          target_per_week: stored.target_per_week || normalized.count,
        });
      } else {
        setHabit(null);
      }
      setLogs(checkIns);
    } catch (cause) {
      if (isActive && !isActive()) return;
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (!isActive || isActive()) setLoading(false);
    }
  }, [closeDetail, id]);
  useFocusEffect(useCallback(() => {
    let active = true;
    void load(() => active);
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDetail();
      return true;
    });
    return () => {
      active = false;
      backSubscription.remove();
    };
  }, [closeDetail, load]));

  useEffect(() => {
    return onDatabaseMutation((source) => {
      if (source === 'sync' || source === 'reset') {
        void load();
      }
    });
  }, [load]);

  const metrics = useMemo(() => {
    const streakInfo = computeHabitStreak(habit, logs);
    const periodProgress = habit ? getPeriodProgress(habit, logs) : null;
    const averageTimestamp = logs.length
      ? logs.reduce((total, log) => total + new Date(log.completed_at).getTime(), 0) / logs.length
      : 0;
    const avg = averageTimestamp ? new Date(averageTimestamp) : null;
    return {
      streak: streakInfo.current,
      longest: streakInfo.longest,
      streakUnitPlural: streakInfo.unitPlural,
      count: logs.length,
      progress: periodProgress?.percent ?? 0,
      progressLabel: periodProgress?.label ?? '0 / 3 this week',
      avgTime: avg ? timeFormatter.format(avg) : '—',
      avgDate: avg ? shortDateFormatter.format(avg) : 'No check-ins yet',
    };
  }, [habit, logs]);

  const heatmap = useMemo(() => {
    const today = new Date();
    const newestStart = startOfWeek(today);
    newestStart.setDate(newestStart.getDate() + monthOffset * 28);
    const oldest = new Date(newestStart);
    oldest.setDate(oldest.getDate() - (weeksInView - 1) * 7);
    const accent = habit?.color || '#f4435d';
    const intensity = habit ? buildHeatmapIntensity(habit, logs) : null;
    const weeks = Array.from({ length: weeksInView }, (_, week) =>
      Array.from({ length: 7 }, (_, dayOffset) => {
        const date = new Date(oldest);
        date.setDate(date.getDate() + week * 7 + dayOffset);
        const key = dateKey(date);
        const future = date > today;
        return {
          key,
          color: intensity
            ? intensity.getCellColor(date, key, future, accent, resolvedTheme)
            : future
              ? palette.heatmapFuture
              : palette.heatmapEmpty,
        };
      }),
    );
    const last = new Date(oldest);
    last.setDate(last.getDate() + weeksInView * 7 - 1);
    return { weeks, range: `${shortDateYearFormatter.format(oldest)} — ${shortDateYearFormatter.format(last)}` };
  }, [habit, logs, monthOffset, palette.heatmapEmpty, palette.heatmapFuture, resolvedTheme]);

  const monthlyLogs = useMemo<MonthlyLogSection[]>(() => {
    const groups = new Map<string, MonthlyLogSection>();
    for (const log of logs) {
      const month = log.date.slice(0, 7);
      let group = groups.get(month);
      if (!group) {
        group = { key: month, title: formatDate(`${month}-15`, monthYearFormatter), data: [] };
        groups.set(month, group);
      }
      const completedDate = new Date(log.completed_at);
      group.data.push({
        ...log,
        shortDate: formatDate(log.date, shortDateFormatter),
        longDate: formatDate(log.date, longDateFormatter),
        timeLabel: Number.isNaN(completedDate.getTime()) ? '' : timeFormatter.format(completedDate),
      });
    }
    return [...groups.values()];
  }, [logs]);

  let content: React.ReactNode;
  if (loading) {
    content = <View style={[styles.center, { paddingTop: insets.top }]}><ActivityIndicator color={palette.pink} /><Text style={styles.stateText}>Loading habit insights…</Text></View>;
  } else if (error) {
    content = <View style={[styles.center, { padding: 28, paddingTop: insets.top + 28 }]}><Text style={styles.stateTitle}>Couldn’t load this habit</Text><Text style={styles.stateText}>{error}</Text><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>;
  } else if (!habit) {
    content = <View style={[styles.center, { paddingTop: insets.top }]}><Text style={styles.stateTitle}>Habit not found</Text><Pressable onPress={closeDetail} style={styles.retry}><Text style={styles.retryText}>Go back</Text></Pressable></View>;
  } else {
    const accent = habit.color || '#f4435d';
    const readableAccent = getReadableAccent(accent, resolvedTheme);
    const icon = initialsIcon(habit.title);
    const started = formatDate(habit.created_at.slice(0, 10), shortDateFormatter);
    const targetInfo = getHabitTarget(habit);
    const frequencyLabel = formatHabitFrequency(targetInfo.count, targetInfo.period);

    const metricCard = (key: string, label: string, value: string, foot: React.ReactNode, glyph: React.ReactNode, valueSize = 48) => (
      <View key={key} style={styles.metricCard}>
        <View style={styles.metricTitle}>{glyph}<Text style={styles.metricLabel} numberOfLines={1}>{label}</Text></View>
        <Text style={[styles.metricValue, { color: readableAccent, fontSize: valueSize }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
        {foot != null && <Text style={styles.metricFoot} numberOfLines={1}>{foot}</Text>}
        {key === 'progress' && <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${metrics.progress}%`, backgroundColor: accent }]} /></View>}
      </View>
    );

    content = (
      <SectionList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 26), paddingBottom: Math.max(insets.bottom + 28, 40) }]}
        sections={monthlyLogs}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        initialNumToRender={12}
        maxToRenderPerBatch={15}
        windowSize={5}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit habit"
                onPress={() => {
                  haptics.light();
                  router.push(`/habit/edit/${habit.id}`);
                }}
                style={styles.headerButton}
              >
                <Feather name="edit-2" size={19} color={palette.iconMuted} />
              </Pressable>
              <View style={styles.titleBlock}>
                <View style={styles.titleLine}><Ionicons name={icon} size={23} color={readableAccent} /><Text numberOfLines={1} style={styles.title}>{habit.title}</Text></View>
                <View style={styles.subtitleRow}>
                  <Text numberOfLines={1} style={styles.subtitle}>{frequencyLabel}</Text>
                  {habit.reminder_enabled ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Reminder ${formatHabitReminderSummary(habit, weekStart)}, tap to edit`}
                      onPress={() => {
                        haptics.light();
                        router.push(`/habit/edit/${habit.id}`);
                      }}
                      style={styles.reminderBadge}
                    >
                      <Ionicons name="notifications" size={11} color={readableAccent} />
                      <Text
                        numberOfLines={1}
                        style={[styles.reminderBadgeText, { color: readableAccent }]}
                      >
                        {formatHabitReminderSummary(habit, weekStart)}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close habit details" onPress={closeDetail} style={styles.headerButton}><Feather name="x" size={23} color={palette.iconMuted} /></Pressable>
            </View>

            <View style={[styles.heatCard, getTintedCardStyle(accent, resolvedTheme)]}>
              <View style={styles.heatGrid}>
                <View style={styles.weekdayColumn}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
                <View style={styles.weeksGrid}>{heatmap.weeks.map((week, weekIndex) => (
                  <View key={weekIndex} style={styles.weekColumn}>{week.map((cell) => (
                    <View key={cell.key} style={[styles.heatCell, { backgroundColor: cell.color }]} />
                  ))}</View>
                ))}</View>
              </View>
              <View style={styles.rangeRow}>
                <Pressable
                  accessibilityLabel="Previous heatmap range"
                  onPress={() => {
                    haptics.selection();
                    setMonthOffset((offset) => offset - 1);
                  }}
                  style={styles.rangeButton}
                >
                  <Feather name="chevron-left" size={19} color={palette.textPrimary} />
                </Pressable>
                <Text style={styles.rangeText}>{heatmap.range}</Text>
                <Pressable
                  accessibilityLabel="Next heatmap range"
                  onPress={() => {
                    haptics.selection();
                    setMonthOffset((offset) => Math.min(0, offset + 1));
                  }}
                  disabled={monthOffset === 0}
                  style={[styles.rangeButton, monthOffset === 0 && styles.disabled]}
                >
                  <Feather name="chevron-right" size={19} color={palette.textPrimary} />
                </Pressable>
              </View>
            </View>

            <View style={styles.metricsGrid}>
              {metricCard('streak', 'Streak', String(metrics.streak), <>Longest <Text style={styles.metricFootValue}>{metrics.longest} {metrics.streakUnitPlural}</Text></>, <Ionicons name="flame" size={17} color={palette.icon} />)}
              {metricCard('total', 'Total Check-Ins', String(metrics.count), <>Started <Text style={styles.metricFootValue}>{started}</Text></>, <Feather name="check-square" size={16} color={palette.icon} />)}
              {metricCard('time', 'Avg. Log Time', metrics.avgTime, metrics.avgDate, <Feather name="clock" size={16} color={palette.icon} />, 40)}
              {metricCard('progress', 'Goal Progress', `${metrics.progress}%`, metrics.progressLabel, <Feather name="target" size={17} color={palette.icon} />)}
            </View>

            <View style={styles.recordsHeader}><Text style={styles.recordsTitle}>Records</Text></View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyRecords}><Text style={styles.emptyTitle}>Your history starts here</Text><Text style={styles.emptyText}>Check in to this habit and your records will show up here.</Text></View>
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.monthHeader, section.key !== monthlyLogs[0]?.key && styles.monthHeaderSpaced]}>
            <Text style={styles.monthTitle}>{section.title}</Text>
            <View style={styles.monthCount}><Text style={styles.monthCountText}>{section.data.length}</Text></View>
          </View>
        )}
        renderItem={({ item: log, index, section }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit check-in from ${log.longDate}`} onPress={() => router.push(`/checkin/edit/${log.id}`)} style={[styles.recordRow, index === section.data.length - 1 && styles.recordLast]}>
            <View style={styles.recordDate}><View style={[styles.recordDot, { backgroundColor: accent }]} /><Text style={styles.recordDay}>{log.shortDate}</Text></View>
            <Text style={styles.recordTime}>{log.timeLabel}</Text>
          </Pressable>
        )}
      />
    );
  }

  return (
    <View style={styles.overlay}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, backdropAnimatedStyle]} />
      <GestureDetector gesture={swipeBackGesture}>
        <Animated.View style={[styles.screen, animatedContainerStyle]}>
          {content}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'transparent' },
    backdrop: { backgroundColor: '#000000' },
    screen: { flex: 1, backgroundColor: palette.bg },
    content: { paddingHorizontal: 18 },
    listHeader: { gap: 19, marginBottom: 19 },
    center: { flex: 1, backgroundColor: palette.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
    stateTitle: { color: palette.text, fontSize: 19, fontFamily: fonts.semibold },
    stateText: { color: palette.textMuted, fontSize: 14, fontFamily: fonts.regular, textAlign: 'center' },
    retry: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 22, backgroundColor: palette.retryBg },
    retryText: { color: palette.retryText, fontFamily: fonts.semibold },
    header: { minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 2 },
    headerButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: palette.headerButtonBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: { flex: 1, alignItems: 'center', gap: 3 },
    titleLine: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { color: palette.textPrimary, fontSize: 19, fontFamily: fonts.medium, flexShrink: 1 },
    subtitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
    subtitle: { color: palette.textMuted, fontSize: 12, fontFamily: fonts.regular },
    reminderBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: palette.pillBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
    },
    reminderBadgeText: {
      fontSize: 11,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    heatCard: { padding: 16, paddingTop: 18, paddingBottom: 13, borderRadius: 26, borderWidth: 0.5, backgroundColor: palette.cardSubtle, overflow: 'hidden', gap: 14 },
    heatGrid: { flexDirection: 'row', gap: 10 },
    weekdayColumn: { justifyContent: 'space-between', paddingVertical: 1, width: 14 },
    weekday: { color: palette.textSecondary, fontSize: 11, fontFamily: fonts.regular, height: 13, textAlign: 'center' },
    weeksGrid: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
    weekColumn: { flex: 1, justifyContent: 'space-between', gap: 4 },
    heatCell: { width: '100%', aspectRatio: 1, borderRadius: 3 },
    rangeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    rangeButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.rangeButtonBg, alignItems: 'center', justifyContent: 'center' },
    rangeText: { color: palette.textPrimary, fontSize: 12, fontFamily: fonts.regular, flex: 1, textAlign: 'center' },
    disabled: { opacity: 0.35 },
    metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    metricCard: {
      width: '48%',
      flexGrow: 1,
      flexBasis: '46%',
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
    metricTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    metricLabel: { color: palette.textPrimary, fontSize: 13, fontFamily: fonts.regular, flexShrink: 1 },
    metricValue: { fontFamily: fonts.statNumber, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
    metricFoot: { color: palette.textMuted, fontSize: 12, fontFamily: fonts.regular },
    metricFootValue: { color: palette.text, fontFamily: fonts.regular },
    progressTrack: { height: 6, width: '100%', borderRadius: 4, backgroundColor: palette.progressTrackSolid, overflow: 'hidden', marginTop: 2 },
    progressFill: { height: '100%', borderRadius: 4 },
    recordsHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    recordsTitle: { color: palette.textPrimary, fontSize: 18, fontFamily: fonts.semibold },
    monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, paddingVertical: 3, marginBottom: 7 },
    monthHeaderSpaced: { marginTop: 12 },
    monthTitle: { color: palette.textMuted, fontSize: 17, fontFamily: fonts.regular },
    monthCount: { minWidth: 28, height: 25, paddingHorizontal: 8, borderRadius: 14, backgroundColor: palette.monthCountBg, alignItems: 'center', justifyContent: 'center' },
    monthCountText: { color: palette.monthCountText, fontSize: 12, fontFamily: fonts.semibold },
    recordRow: {
      minHeight: 57,
      paddingHorizontal: 17,
      marginBottom: 7,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.card,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.recordDivider,
    },
    recordLast: { borderBottomWidth: 0, borderBottomLeftRadius: 17, borderBottomRightRadius: 17 },
    recordDate: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    recordDot: { width: 7, height: 7, borderRadius: 4 },
    recordDay: { color: palette.textPrimary, fontSize: 15, fontFamily: fonts.regular },
    recordTime: { color: palette.textMuted, fontSize: 14, fontFamily: fonts.regular, fontVariant: ['tabular-nums'] },
    emptyRecords: { padding: 20, gap: 6, backgroundColor: palette.card, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: palette.borderCard },
    emptyTitle: { color: palette.textPrimary, fontSize: 16, fontFamily: fonts.semibold },
    emptyText: { color: palette.textMuted, fontSize: 13, lineHeight: 19, fontFamily: fonts.regular },
  });
}
