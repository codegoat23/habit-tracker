import { CheckIn, Habit, createCheckIn, deleteLatestCheckInForDate, todayKey } from '@/db/habits';
import { fonts } from '@/theme/fonts';
import {
  buildHeatmapIntensity,
  dateKey,
  getPeriodProgress,
  rgbaFor,
  startOfWeek,
} from '@/utils/habit-progress';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useWindowDimensions, type DimensionValue } from 'react-native';

export { rgbaFor };

const WEEKS = 8;

type WeekCell = { date: Date; key: string; future: boolean };

type HabitCardProps = {
  habit: Habit;
  logs: CheckIn[];
  onChanged: () => Promise<void> | void;
  showHeatmap?: boolean;
  showProgress?: boolean;
  weeks?: WeekCell[][];
  width?: DimensionValue;
};

export function HabitCard({
  habit,
  logs,
  onChanged,
  showHeatmap = true,
  showProgress = false,
  weeks = [],
  width = '100%',
}: HabitCardProps) {
  const today = todayKey();
  const habitLogs = useMemo(() => logs.filter((log) => log.habit_id === habit.id), [logs, habit.id]);
  const progress = useMemo(() => getPeriodProgress(habit, habitLogs), [habit, habitLogs]);
  const intensity = useMemo(
    () => (showHeatmap ? buildHeatmapIntensity(habit, habitLogs) : null),
    [habit, habitLogs, showHeatmap],
  );

  const handleAddCheckIn = async () => {
    try {
      await createCheckIn(habit.id, today);
      await onChanged();
    } catch (cause) {
      Alert.alert('Could not update check-in', String(cause));
    }
  };

  const handleUndoCheckIn = async () => {
    try {
      await deleteLatestCheckInForDate(habit.id, today);
      await onChanged();
    } catch (cause) {
      Alert.alert('Could not undo check-in', String(cause));
    }
  };

  const showUndo = progress.todayCount > 0;
  const isComplete = progress.isPeriodComplete;

  return (
    <View
      style={[
        styles.habitCard,
        !showHeatmap && styles.habitCardCompact,
        {
          width,
          borderColor: rgbaFor(habit.color, 0.22),
          backgroundImage: `linear-gradient(180deg, ${rgbaFor(habit.color, 0.04)} 0%, ${rgbaFor(habit.color, 0.12)} 50%, ${rgbaFor(habit.color, 0.26)} 100%)`,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${habit.title} analysis`}
        onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
        style={[styles.habitContent, !showHeatmap && styles.habitContentCompact]}
      >
        <View style={styles.habitTitleRow}>
          <View style={[styles.colorMark, { backgroundColor: habit.color }]} />
          <Text numberOfLines={1} style={[styles.habitName, !showHeatmap && styles.habitNameCompact]}>
            {habit.title}
          </Text>
          {showHeatmap ? (
            <Text style={[styles.compactGoalBadge, isComplete && { color: habit.color }]} numberOfLines={1}>
              {progress.shortLabel}
            </Text>
          ) : null}
        </View>

        {showProgress ? (
          <View style={styles.progressSection}>
            <View style={styles.progressStatBlock}>
              <Text
                style={[styles.progressStatValue, { color: habit.color }]}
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
                        backgroundColor: intensity.getCellColor(day.date, day.key, day.future, habit.color),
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
            accessibilityLabel={`Undo latest ${habit.title} check-in`}
            onPress={() => void handleUndoCheckIn()}
            style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="arrow-u-left-top" size={20} color="#f5f5f5" />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isComplete
              ? `${habit.title} goal complete (${progress.label}). Tap to log an extra check-in.`
              : `Check in ${habit.title} (${progress.label})`
          }
          onPress={() => void handleAddCheckIn()}
          style={({ pressed }) => [
            styles.checkinButton,
            { backgroundColor: isComplete ? 'rgba(255, 255, 255, 0.1)' : '#ffffff' },
            pressed && styles.pressed,
          ]}
        >
          {isComplete ? (
            <Ionicons name="checkmark-circle" size={24} color="#ffffff" />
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
};

export function HabitCardGrid({
  habits,
  logs,
  onChanged,
  showHeatmap = true,
  showProgress = false,
}: HabitCardGridProps) {
  const { width } = useWindowDimensions();
  const columns = width < 355 ? 1 : 2;
  const cardWidth: DimensionValue = columns === 1 ? '100%' : '48%';

  const weeks = useMemo(() => {
    if (!showHeatmap) return [];
    const currentMonday = startOfWeek(new Date());
    const firstDay = new Date(currentMonday);
    firstDay.setDate(firstDay.getDate() - (WEEKS - 1) * 7);
    const nowTime = Date.now();
    const weekCells: WeekCell[] = Array.from({ length: WEEKS * 7 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(date.getDate() + index);
      return { date, key: dateKey(date), future: date.getTime() > nowTime };
    });
    return Array.from({ length: WEEKS }, (_, week) => weekCells.slice(week * 7, week * 7 + 7));
  }, [showHeatmap]);

  return (
    <View style={styles.grid}>
      {habits.map((habit) => (
        <HabitCard
          key={habit.id}
          habit={habit}
          logs={logs}
          onChanged={onChanged}
          showHeatmap={showHeatmap}
          showProgress={showProgress}
          weeks={weeks}
          width={cardWidth}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  habitCard: {
    minHeight: 204,
    padding: 4,
    borderRadius: 26,
    borderWidth: 0.5,
    backgroundColor: '#0b0b0d',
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
    color: '#f4f4f4',
    fontSize: 13,
    fontFamily: fonts.semibold,
  },
  habitNameCompact: {
    fontSize: 14,
  },
  compactGoalBadge: {
    color: '#9c9ca3',
    fontSize: 10.5,
    fontFamily: fonts.medium,
    fontVariant: ['tabular-nums'],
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
    color: '#a8a8b0',
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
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
    color: '#111111',
    fontSize: 13,
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.74,
  },
});
