import {
  CheckIn,
  Habit,
  createCheckInIfAllowed,
  deleteCheckInsForDate,
  deleteLatestCheckInForDate,
  todayKey,
} from '@/db/habits';
import {
  getReadableAccent,
  getTintedCardStyle,
  type AppThemePalette,
} from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import {
  buildHeatmapIntensity,
  dateKey,
  getPeriodProgress,
  rgbaFor,
  startOfWeek,
} from '@/utils/habit-progress';
import { haptics } from '@/utils/haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useWindowDimensions, type DimensionValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export { rgbaFor };

function UndoUTurnIcon({ size = 19, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 14L4 9L9 4"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M4 9H14.5C17.5376 9 20 11.4624 20 14.5C20 17.5376 17.5376 20 14.5 20H9"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const WEEKS = 8;

type WeekCell = { date: Date; key: string; future: boolean };

type HabitCardProps = {
  habit: Habit;
  logs: CheckIn[];
  onChanged: () => Promise<void> | void;
  showHeatmap?: boolean;
  showProgress?: boolean;
  today?: string;
  weeks?: WeekCell[][];
  width?: DimensionValue;
};

export function HabitCard({
  habit,
  logs,
  onChanged,
  showHeatmap = true,
  showProgress = false,
  today,
  weeks = [],
  width = '100%',
}: HabitCardProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const activeToday = today ?? todayKey();
  const referenceDate = useMemo(() => new Date(`${activeToday}T12:00:00`), [activeToday]);
  const [busy, setBusy] = useState(false);
  const habitLogs = useMemo(() => logs.filter((log) => log.habit_id === habit.id), [logs, habit.id]);
  const progress = useMemo(() => getPeriodProgress(habit, habitLogs, referenceDate), [habit, habitLogs, referenceDate]);
  const intensity = useMemo(
    () => (showHeatmap ? buildHeatmapIntensity(habit, habitLogs) : null),
    [habit, habitLogs, showHeatmap],
  );

  const handleAddCheckIn = async () => {
    if (busy || progress.isCheckInLocked) return;
    setBusy(true);
    try {
      const completesGoal = !progress.isPeriodComplete && progress.done + 1 >= progress.target;
      const created = await createCheckInIfAllowed(habit, activeToday);
      if (created) {
        if (completesGoal) {
          haptics.goalComplete();
        } else {
          haptics.checkIn();
        }
        await onChanged();
      }
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not update check-in', String(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoCheckIn = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (progress.period === 'day') {
        await deleteLatestCheckInForDate(habit.id, activeToday);
      } else {
        await deleteCheckInsForDate(habit.id, activeToday);
      }
      haptics.undo();
      await onChanged();
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not undo check-in', String(cause));
    } finally {
      setBusy(false);
    }
  };

  const showUndo = progress.todayCount > 0;
  const isPeriodComplete = progress.isPeriodComplete;
  const showCheckedState = progress.period === 'day' ? isPeriodComplete : progress.isCheckInLocked;
  const isCheckInDisabled = busy || progress.isCheckInLocked;
  const readableAccent = getReadableAccent(habit.color, resolvedTheme);

  const checkinA11yLabel =
    progress.period === 'day'
      ? isPeriodComplete
        ? `${habit.title} goal complete (${progress.label}). Tap to log an extra check-in.`
        : `Check in ${habit.title} (${progress.label})`
      : isPeriodComplete
        ? `${habit.title} goal complete (${progress.label}).`
        : progress.isDoneToday
          ? `${habit.title} checked in for today (${progress.label}).`
          : `Check in ${habit.title} (${progress.label})`;

  return (
    <View
      style={[
        styles.habitCard,
        !showHeatmap && styles.habitCardCompact,
        { width },
        getTintedCardStyle(habit.color, resolvedTheme),
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${habit.title} analysis`}
        onPress={() => {
          haptics.light();
          router.push({ pathname: '/habit/[id]', params: { id: habit.id } });
        }}
        style={[styles.habitContent, !showHeatmap && styles.habitContentCompact]}
      >
        <View style={styles.habitTitleRow}>
          <View style={[styles.colorMark, { backgroundColor: habit.color }]} />
          <Text numberOfLines={1} style={[styles.habitName, !showHeatmap && styles.habitNameCompact]}>
            {habit.title}
          </Text>
        </View>

        {showProgress ? (
          <View style={styles.progressSection}>
            <View style={styles.progressStatBlock}>
              <Text
                style={[styles.progressStatValue, { color: readableAccent }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {progress.done}/{progress.target}
              </Text>
              <Text style={styles.progressPeriod} numberOfLines={1}>
                {progress.periodPhrase}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progress.percent}%`,
                    backgroundColor: habit.color,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}

        {showHeatmap && intensity ? (
          <View style={styles.heatmapColumns}>
            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.heatmapColumn}>
                {week.map((day) => (
                  <View
                    key={day.key}
                    style={[
                      styles.heatCell,
                      {
                        backgroundColor: intensity.getCellColor(
                          day.date,
                          day.key,
                          day.future,
                          habit.color,
                          resolvedTheme,
                        ),
                      },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>

      <View style={styles.actionRow}>
        {showUndo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              progress.period === 'day'
                ? `Undo latest ${habit.title} check-in`
                : `Undo today's ${habit.title} check-in`
            }
            disabled={busy}
            onPress={() => void handleUndoCheckIn()}
            style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}
          >
            <UndoUTurnIcon size={19} color={palette.icon} />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={checkinA11yLabel}
          accessibilityState={{ disabled: isCheckInDisabled }}
          disabled={isCheckInDisabled}
          onPress={() => void handleAddCheckIn()}
          style={({ pressed }) => [
            styles.checkinButton,
            { backgroundColor: showCheckedState ? palette.overlayButtonBg : palette.primaryButtonBg },
            showCheckedState && isPeriodComplete && {
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: rgbaFor(habit.color, resolvedTheme === 'light' ? 0.45 : 0.35),
            },
            pressed && !isCheckInDisabled && styles.pressed,
          ]}
        >
          {showCheckedState ? (
            <Ionicons name="checkmark-circle" size={24} color={isPeriodComplete ? readableAccent : palette.text} />
          ) : (
            <Text style={styles.checkinText}>Check-in</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

type HabitCardGridProps = {
  habits: Habit[];
  logs: CheckIn[];
  onChanged: () => Promise<void> | void;
  showHeatmap?: boolean;
  showProgress?: boolean;
  today?: string;
};

export function HabitCardGrid({
  habits,
  logs,
  onChanged,
  showHeatmap = true,
  showProgress = false,
  today,
}: HabitCardGridProps) {
  const activeToday = today ?? todayKey();
  const { width } = useWindowDimensions();
  const columns = width < 355 ? 1 : 2;
  const cardWidth: DimensionValue = columns === 1 ? '100%' : '48%';

  const weeks = useMemo(() => {
    if (!showHeatmap) return [];
    const currentMonday = startOfWeek(new Date(`${activeToday}T12:00:00`));
    const firstDay = new Date(currentMonday);
    firstDay.setDate(firstDay.getDate() - (WEEKS - 1) * 7);
    const weekCells: WeekCell[] = Array.from({ length: WEEKS * 7 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(date.getDate() + index);
      const key = dateKey(date);
      return { date, key, future: key > activeToday };
    });
    return Array.from({ length: WEEKS }, (_, week) => weekCells.slice(week * 7, week * 7 + 7));
  }, [showHeatmap, activeToday]);

  return (
    <View style={gridStyles.grid}>
      {habits.map((habit) => (
        <HabitCard
          key={habit.id}
          habit={habit}
          logs={logs}
          onChanged={onChanged}
          showHeatmap={showHeatmap}
          showProgress={showProgress}
          today={activeToday}
          weeks={weeks}
          width={cardWidth}
        />
      ))}
    </View>
  );
}

const gridStyles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
});

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    habitCard: {
      minHeight: 204,
      padding: 4,
      borderRadius: 26,
      borderWidth: 0.5,
      backgroundColor: palette.cardSubtle,
      overflow: 'hidden',
      gap: 10,
    },
    habitCardCompact: {
      minHeight: 186,
      padding: 6,
      justifyContent: 'space-between',
      gap: 12,
    },
    habitContent: {
      paddingTop: 8,
      paddingHorizontal: 8,
      gap: 10,
    },
    habitContentCompact: {
      paddingTop: 10,
      paddingHorizontal: 10,
      gap: 11,
    },
    habitTitleRow: {
      minHeight: 20,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    colorMark: {
      width: 11,
      height: 11,
      borderRadius: 5.5,
    },
    habitName: {
      flex: 1,
      color: palette.textPrimary,
      fontSize: 13,
      fontFamily: fonts.semibold,
    },
    habitNameCompact: {
      fontSize: 14,
    },
    progressSection: {
      gap: 8,
    },
    progressStatBlock: {
      gap: 2,
    },
    progressStatValue: {
      fontSize: 48,
      fontFamily: fonts.statNumber,
      letterSpacing: -1.5,
      fontVariant: ['tabular-nums'],
    },
    progressPeriod: {
      color: palette.textMuted,
      fontSize: 12,
      fontFamily: fonts.regular,
    },
    progressTrack: {
      height: 6,
      width: '100%',
      borderRadius: 999,
      backgroundColor: palette.progressTrack,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 999,
    },
    heatmapColumns: {
      minHeight: 112,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 3,
    },
    heatmapColumn: {
      flex: 1,
      justifyContent: 'space-between',
      gap: 3,
    },
    heatCell: {
      width: '100%',
      flex: 1,
      borderRadius: 3,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    undoButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: palette.overlayButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkinButton: {
      flex: 1,
      height: 44,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkinText: {
      color: palette.primaryButtonText,
      fontSize: 13,
      fontFamily: fonts.bold,
      fontVariant: ['tabular-nums'],
    },
    pressed: {
      opacity: 0.74,
    },
  });
}
