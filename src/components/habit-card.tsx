import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useWindowDimensions, type DimensionValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CheckIn, Habit, createCheckIn, deleteCheckIn, todayKey } from '@/db/habits';
import { fonts } from '@/theme/fonts';

const WEEKS = 8;

type WeekCell = { date: Date; key: string; future: boolean };

function keyFor(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function mondayFor(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function rgbaFor(color: string, alpha: number) {
  if (!/^#[\da-f]{6}$/i.test(color)) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}, ${alpha})`;
}

type HabitCardProps = {
  habit: Habit;
  logs: CheckIn[];
  onChanged: () => Promise<void> | void;
  showHeatmap?: boolean;
  weeks?: WeekCell[][];
  width?: DimensionValue;
};

export function HabitCard({ habit, logs, onChanged, showHeatmap = true, weeks = [], width = '100%' }: HabitCardProps) {
  const today = todayKey();
  const habitLogs = logs.filter((log) => log.habit_id === habit.id);
  const loggedDays = new Set(habitLogs.map((log) => log.date));
  const hasToday = loggedDays.has(today);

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
          <Text numberOfLines={1} style={[styles.habitName, !showHeatmap && styles.habitNameCompact]}>{habit.title}</Text>
        </View>
        {showHeatmap ? (
          <View style={styles.heatmapColumns}>
            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.heatmapColumn}>
                {week.map((day) => {
                  const active = loggedDays.has(day.key);
                  return (
                    <View
                      key={day.key}
                      style={[
                        styles.heatCell,
                        {
                          backgroundColor: day.future
                            ? 'rgba(255, 255, 255, 0.05)'
                            : active
                              ? habit.color
                              : 'rgba(255, 255, 255, 0.1)',
                          opacity: active ? 0.76 + (day.date.getDate() % 3) * 0.1 : 1,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasToday ? `Undo ${habit.title} check-in` : `Check in ${habit.title}`}
        onPress={async () => {
          try {
            const todayLog = habitLogs.find((log) => log.date === today);
            if (todayLog) await deleteCheckIn(todayLog.id);
            else await createCheckIn(habit.id);
            await onChanged();
          } catch (cause) {
            Alert.alert('Could not update check-in', String(cause));
          }
        }}
        style={[
          styles.checkinButton,
          { backgroundColor: hasToday ? 'rgba(255, 255, 255, 0.1)' : '#ffffff' },
        ]}
      >
        {hasToday ? (
          <Ionicons name="checkmark-circle" size={24} color="#ffffff" />
        ) : (
          <Text style={styles.checkinText}>Check-in</Text>
        )}
      </Pressable>
    </View>
  );
}

type HabitCardGridProps = {
  habits: Habit[];
  logs: CheckIn[];
  onChanged: () => Promise<void> | void;
  showHeatmap?: boolean;
};

export function HabitCardGrid({ habits, logs, onChanged, showHeatmap = true }: HabitCardGridProps) {
  const { width } = useWindowDimensions();
  const columns = width < 355 ? 1 : 2;
  const cardWidth: DimensionValue = columns === 1 ? '100%' : '48%';

  const weeks = useMemo(() => {
    if (!showHeatmap) return [];
    const currentMonday = mondayFor(new Date());
    const firstDay = new Date(currentMonday);
    firstDay.setDate(firstDay.getDate() - (WEEKS - 1) * 7);
    const nowTime = Date.now();
    const weekCells: WeekCell[] = Array.from({ length: WEEKS * 7 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(date.getDate() + index);
      return { date, key: keyFor(date), future: date.getTime() > nowTime };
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
    minHeight: 108,
    padding: 6,
    justifyContent: 'space-between',
    gap: 14,
  },
  habitContent: {
    paddingTop: 8,
    paddingHorizontal: 8,
    gap: 10,
  },
  habitContentCompact: {
    paddingTop: 10,
    paddingHorizontal: 10,
  },
  habitTitleRow: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorMark: {
    width: 12,
    height: 12,
    borderRadius: 6,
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
  checkinButton: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinText: {
    color: '#111111',
    fontSize: 13,
    fontFamily: fonts.bold,
  },
});
