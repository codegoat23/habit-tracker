import { ReminderTimeModal } from '@/components/reminder-time-modal';
import {
  ALL_REMINDER_WEEKDAYS,
  DEFAULT_MULTI_DAILY_REMINDER_TIME,
  DEFAULT_REMINDER_INTERVAL_HOURS,
  DEFAULT_REMINDER_TIME,
  MAX_REMINDER_INTERVAL_HOURS,
  TargetPeriod,
  deleteHabit,
  getDefaultReminderWeekdays,
  getHabit,
  getSetting,
  normalizeReminderIntervalHours,
  normalizeReminderTime,
  parseReminderWeekdays,
  saveHabit,
  type ReminderWeekday,
} from '@/db/habits';
import {
  ACCENT_COLORS,
  getReadableAccent,
  type AppThemePalette,
} from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { TARGET_MAX_BY_PERIOD, formatHabitFrequency, getHabitTarget } from '@/utils/habit-progress';
import { haptics } from '@/utils/haptics';
import {
  WEEKDAY_META,
  formatReminderTime,
  formatReminderWeekdays,
  getDailyReminderSlots,
  getOrderedWeekdays,
  isNotificationsSupported,
  requestNotificationPermission,
  type WeekStartDay,
} from '@/utils/notifications';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HABIT_SWATCHES = [
  ACCENT_COLORS.pink,
  ACCENT_COLORS.green,
  ACCENT_COLORS.blue,
  ACCENT_COLORS.yellow,
  ACCENT_COLORS.purple,
];

const PERIOD_OPTIONS: {
  value: TargetPeriod;
  label: string;
  max: number;
  presets: number[];
  singular: string;
  plural: string;
}[] = [
  { value: 'day', label: 'Per Day', max: TARGET_MAX_BY_PERIOD.day, presets: [1, 2, 3, 5, 8], singular: 'time', plural: 'times' },
  { value: 'week', label: 'Per Week', max: TARGET_MAX_BY_PERIOD.week, presets: [1, 2, 3, 5, 7], singular: 'day', plural: 'days' },
  { value: 'month', label: 'Per Month', max: TARGET_MAX_BY_PERIOD.month, presets: [1, 4, 10, 15, 20], singular: 'day', plural: 'days' },
];

const INTERVAL_PRESETS = [0, 1, 2, 3, 4, 6] as const;

type HabitSheetProps = {
  habitId?: string;
};

export function HabitSheet({ habitId }: HabitSheetProps) {
  const isEditing = Boolean(habitId);
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(ACCENT_COLORS.pink);
  const [targetPeriod, setTargetPeriod] = useState<TargetPeriod>('day');
  const [targetCount, setTargetCount] = useState(1);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState(DEFAULT_REMINDER_TIME);
  const [reminderIntervalHours, setReminderIntervalHours] = useState(0);
  const [reminderWeekdays, setReminderWeekdays] = useState<ReminderWeekday[]>([]);
  const [weekStart, setWeekStart] = useState<WeekStartDay>('Monday');
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [loading, setLoading] = useState(isEditing);
  const [busy, setBusy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const hasCustomReminderTimeRef = useRef(isEditing);
  const hasCustomIntervalRef = useRef(isEditing);
  const hasCustomWeekdaysRef = useRef(false);

  useEffect(() => {
    let active = true;
    getSetting('weekStart', 'Monday')
      .then((stored) => {
        if (active) {
          setWeekStart(stored === 'Sunday' ? 'Sunday' : 'Monday');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!habitId) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    getHabit(habitId)
      .then((habit) => {
        if (!active) return;
        if (habit) {
          const target = getHabitTarget(habit);
          const parsedWeekdays = parseReminderWeekdays(habit.reminder_weekdays);
          const interval = normalizeReminderIntervalHours(habit.reminder_interval_hours);
          hasCustomReminderTimeRef.current = true;
          hasCustomIntervalRef.current = true;
          hasCustomWeekdaysRef.current = parsedWeekdays.length > 0;
          setTitle(habit.title);
          setDescription(habit.description);
          setColor(habit.color || ACCENT_COLORS.pink);
          setTargetPeriod(target.period);
          setTargetCount(target.count);
          setReminderEnabled(Boolean(habit.reminder_enabled));
          setReminderTime(normalizeReminderTime(habit.reminder_time));
          setReminderIntervalHours(interval);
          if (target.period === 'week' && habit.reminder_enabled && parsedWeekdays.length === 0) {
            setReminderWeekdays([...ALL_REMINDER_WEEKDAYS]);
          } else {
            setReminderWeekdays(parsedWeekdays);
          }
        }
      })
      .catch((cause) => {
        if (active) Alert.alert('Could not load habit', String(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [habitId]);

  const activePeriodMeta = PERIOD_OPTIONS.find((option) => option.value === targetPeriod) ?? PERIOD_OPTIONS[0];
  const isMultiDaily = targetPeriod === 'day' && targetCount > 1;
  const isWeekly = targetPeriod === 'week';
  const orderedWeekdays = useMemo(() => getOrderedWeekdays(weekStart), [weekStart]);
  const dailySlots = useMemo(
    () => (isMultiDaily ? getDailyReminderSlots(reminderTime, targetCount, reminderIntervalHours) : []),
    [isMultiDaily, reminderTime, targetCount, reminderIntervalHours],
  );

  const applyMultiDailyDefaults = () => {
    if (!hasCustomIntervalRef.current && reminderIntervalHours === 0) {
      setReminderIntervalHours(DEFAULT_REMINDER_INTERVAL_HOURS);
    }
    if (!hasCustomReminderTimeRef.current && reminderTime === DEFAULT_REMINDER_TIME) {
      setReminderTime(DEFAULT_MULTI_DAILY_REMINDER_TIME);
    }
  };

  const handleSelectPeriod = (nextPeriod: TargetPeriod) => {
    haptics.selection();
    const meta = PERIOD_OPTIONS.find((option) => option.value === nextPeriod) ?? PERIOD_OPTIONS[0];
    const nextCount = Math.min(meta.max, Math.max(1, targetCount));
    setTargetPeriod(nextPeriod);
    setTargetCount(nextCount);

    if (reminderEnabled) {
      if (nextPeriod === 'day' && nextCount > 1) {
        applyMultiDailyDefaults();
      } else if (nextPeriod === 'week' && reminderWeekdays.length === 0) {
        setReminderWeekdays(getDefaultReminderWeekdays(nextCount));
      }
    }
  };

  const applyTargetCount = (nextCount: number) => {
    const clamped = Math.min(activePeriodMeta.max, Math.max(1, nextCount));
    setTargetCount(clamped);

    if (reminderEnabled) {
      if (targetPeriod === 'day' && clamped > 1) {
        applyMultiDailyDefaults();
      } else if (targetPeriod === 'week' && !hasCustomWeekdaysRef.current) {
        setReminderWeekdays(getDefaultReminderWeekdays(clamped));
      }
    }
  };

  const adjustCount = (delta: number) => {
    haptics.selection();
    applyTargetCount(targetCount + delta);
  };

  const handleSetIntervalHours = (nextHours: number) => {
    haptics.selection();
    hasCustomIntervalRef.current = true;
    setReminderIntervalHours(Math.min(MAX_REMINDER_INTERVAL_HOURS, Math.max(0, nextHours)));
  };

  const handleToggleWeekday = (day: ReminderWeekday) => {
    hasCustomWeekdaysRef.current = true;
    const exists = reminderWeekdays.includes(day);
    if (exists) {
      if (reminderWeekdays.length <= 1) {
        haptics.warning();
        return;
      }
      haptics.selection();
      setReminderWeekdays(reminderWeekdays.filter((item) => item !== day));
    } else {
      haptics.selection();
      setReminderWeekdays([...reminderWeekdays, day].sort((a, b) => a - b));
    }
  };

  const handleToggleReminder = async () => {
    if (reminderEnabled) {
      haptics.toggle(false);
      setReminderEnabled(false);
      return;
    }

    if (!isNotificationsSupported()) {
      haptics.warning();
      Alert.alert('Unsupported platform', 'Habit reminders are available on iOS and Android.');
      return;
    }

    const perm = await requestNotificationPermission();
    if (!perm.granted) {
      haptics.warning();
      if (!perm.canAskAgain) {
        Alert.alert(
          'Notifications disabled',
          'Enable notifications in your device settings to set habit reminders.',
          [
            { text: 'Not now', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings();
              },
            },
          ],
        );
      }
      return;
    }

    haptics.toggle(true);
    setReminderEnabled(true);
    if (targetPeriod === 'day' && targetCount > 1) {
      applyMultiDailyDefaults();
    } else if (targetPeriod === 'week' && reminderWeekdays.length === 0) {
      setReminderWeekdays(getDefaultReminderWeekdays(targetCount));
    }
  };

  const handleClose = () => {
    Keyboard.dismiss();
    router.back();
  };

  const handleSave = async () => {
    if (!title.trim()) {
      haptics.error();
      Alert.alert('Add a title', 'Habit name is required.');
      return;
    }
    setBusy(true);
    try {
      await saveHabit(
        {
          title,
          description,
          color,
          target_count: targetCount,
          target_period: targetPeriod,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime,
          reminder_interval_hours: isMultiDaily ? reminderIntervalHours : 0,
          reminder_weekdays: isWeekly ? reminderWeekdays : [],
        },
        habitId,
      );
      haptics.success();
      Keyboard.dismiss();
      router.back();
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not save habit', String(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!habitId) return;
    haptics.warning();
    Alert.alert('Delete habit?', 'This also removes its check-in history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteHabit(habitId);
            haptics.undo();
            Keyboard.dismiss();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/habits');
            }
          } catch (cause) {
            haptics.error();
            Alert.alert('Could not delete habit', String(cause));
            setBusy(false);
          }
        },
      },
    ]);
  };

  const preferredHeight = Math.max(520, Math.min(680, Math.round(screenHeight * 0.72)));
  const maxHeightAboveKeyboard = Math.max(300, screenHeight - keyboardHeight - insets.top - 16);
  const sheetHeight = Math.min(preferredHeight, maxHeightAboveKeyboard);
  const readableColor = getReadableAccent(color, resolvedTheme);

  return (
    <View style={[styles.backdrop, { paddingBottom: keyboardHeight }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close habit sheet"
        onPress={handleClose}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            paddingBottom: keyboardHeight > 0 ? 14 : Math.max(insets.bottom + 16, 22),
          },
        ]}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{isEditing ? 'Edit habit' : 'New habit'}</Text>
          <View style={styles.headerActions}>
            {isEditing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete habit"
                disabled={busy}
                onPress={handleDelete}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Feather name="trash-2" size={17} color={palette.destructive} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={handleClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color={palette.iconMuted} />
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={palette.chartGreen} />
          </View>
        ) : (
          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Habit name"
              placeholderTextColor={palette.placeholder}
              style={styles.titleInput}
              returnKeyType="next"
            />

            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Description (optional)"
              placeholderTextColor={palette.placeholder}
              multiline
              textAlignVertical="top"
              style={styles.descriptionInput}
            />

            <View style={styles.goalSection}>
              <View style={styles.goalHeaderRow}>
                <Text style={styles.sectionLabel}>Frequency</Text>
                <Text style={[styles.goalSummary, { color: readableColor }]}>
                  {formatHabitFrequency(targetCount, targetPeriod)}
                </Text>
              </View>

              <View style={styles.periodSegment}>
                {PERIOD_OPTIONS.map((option) => {
                  const selected = targetPeriod === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}
                      accessibilityState={{ selected }}
                      onPress={() => handleSelectPeriod(option.value)}
                      style={({ pressed }) => [
                        styles.periodButton,
                        selected && { backgroundColor: color },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.periodLabel, selected && styles.periodLabelActive]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease target count"
                  disabled={targetCount <= 1}
                  onPress={() => adjustCount(-1)}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    targetCount <= 1 && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Feather name="minus" size={17} color={palette.icon} />
                </Pressable>

                <View style={styles.stepperValueWrap}>
                  <Text style={styles.stepperCount}>{targetCount}</Text>
                  <Text style={styles.stepperUnit}>
                    {targetCount === 1 ? activePeriodMeta.singular : activePeriodMeta.plural} / {targetPeriod}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase target count"
                  disabled={targetCount >= activePeriodMeta.max}
                  onPress={() => adjustCount(1)}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    targetCount >= activePeriodMeta.max && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Feather name="plus" size={17} color={palette.icon} />
                </Pressable>
              </View>

              <View style={styles.goalRow}>
                {activePeriodMeta.presets.map((preset) => {
                  const selected = targetCount === preset;
                  return (
                    <Pressable
                      key={preset}
                      accessibilityRole="button"
                      accessibilityLabel={`Set ${preset} ${preset === 1 ? activePeriodMeta.singular : activePeriodMeta.plural} per ${targetPeriod}`}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        haptics.selection();
                        applyTargetCount(preset);
                      }}
                      style={({ pressed }) => [
                        styles.goalPill,
                        selected && { backgroundColor: color, borderColor: color },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.goalText, selected && styles.goalTextActive]}>{preset}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.reminderSection}>
              <Text style={styles.sectionLabel}>Reminder</Text>
              <View style={styles.reminderRow}>
                <View style={styles.reminderLeft}>
                  <Ionicons
                    name={reminderEnabled ? 'notifications' : 'notifications-outline'}
                    size={18}
                    color={reminderEnabled ? readableColor : palette.iconMuted}
                  />
                  <Text style={styles.reminderLabel}>
                    {isWeekly
                      ? 'Weekly reminder'
                      : isMultiDaily && reminderIntervalHours > 0
                        ? 'First reminder'
                        : 'Daily reminder'}
                  </Text>
                </View>

                <View style={styles.reminderRight}>
                  {reminderEnabled ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Reminder time ${formatReminderTime(reminderTime)}`}
                      onPress={() => {
                        haptics.light();
                        Keyboard.dismiss();
                        setReminderModalOpen(true);
                      }}
                      style={({ pressed }) => [styles.timePill, pressed && styles.pressed]}
                    >
                      <Text style={[styles.timePillText, { color: readableColor }]}>
                        {formatReminderTime(reminderTime)}
                      </Text>
                      <Feather name="chevron-right" size={14} color={palette.iconMuted} />
                    </Pressable>
                  ) : null}

                  <Pressable
                    accessibilityRole="switch"
                    accessibilityLabel="Toggle habit reminder"
                    accessibilityState={{ checked: reminderEnabled }}
                    onPress={() => void handleToggleReminder()}
                    hitSlop={8}
                    style={[
                      styles.switchTrack,
                      reminderEnabled && { backgroundColor: color },
                    ]}
                  >
                    <View
                      style={[
                        styles.switchThumb,
                        reminderEnabled && styles.switchThumbOn,
                      ]}
                    />
                  </Pressable>
                </View>
              </View>

              {reminderEnabled && isMultiDaily ? (
                <View style={styles.reminderDetailCard}>
                  <View style={styles.reminderDetailHeader}>
                    <Text style={styles.reminderDetailLabel}>Repeat every</Text>
                    <Text style={[styles.reminderDetailSummary, { color: readableColor }]}>
                      {reminderIntervalHours === 0
                        ? 'Once a day'
                        : reminderIntervalHours === 1
                          ? 'Every 1 hour'
                          : `Every ${reminderIntervalHours} hours`}
                    </Text>
                  </View>

                  <View style={styles.intervalStepperRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease reminder interval"
                      disabled={reminderIntervalHours <= 0}
                      onPress={() => handleSetIntervalHours(reminderIntervalHours - 1)}
                      style={({ pressed }) => [
                        styles.smallStepperButton,
                        reminderIntervalHours <= 0 && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Feather name="minus" size={15} color={palette.icon} />
                    </Pressable>

                    <View style={styles.stepperValueWrap}>
                      <Text style={styles.intervalStepperValue}>
                        {reminderIntervalHours === 0 ? 'Once' : reminderIntervalHours}
                      </Text>
                      {reminderIntervalHours > 0 ? (
                        <Text style={styles.stepperUnit}>
                          {reminderIntervalHours === 1 ? 'hour' : 'hours'}
                        </Text>
                      ) : null}
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase reminder interval"
                      disabled={reminderIntervalHours >= MAX_REMINDER_INTERVAL_HOURS}
                      onPress={() => handleSetIntervalHours(reminderIntervalHours + 1)}
                      style={({ pressed }) => [
                        styles.smallStepperButton,
                        reminderIntervalHours >= MAX_REMINDER_INTERVAL_HOURS && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Feather name="plus" size={15} color={palette.icon} />
                    </Pressable>
                  </View>

                  <View style={styles.intervalPresetRow}>
                    {INTERVAL_PRESETS.map((hours) => {
                      const selected = reminderIntervalHours === hours;
                      const label = hours === 0 ? 'Once' : `${hours}h`;
                      return (
                        <Pressable
                          key={hours}
                          accessibilityRole="button"
                          accessibilityLabel={
                            hours === 0 ? 'Remind once a day' : `Remind every ${hours} hours`
                          }
                          accessibilityState={{ selected }}
                          onPress={() => handleSetIntervalHours(hours)}
                          style={({ pressed }) => [
                            styles.intervalPill,
                            selected && { backgroundColor: color, borderColor: color },
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.intervalPillText,
                              selected && styles.goalTextActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {reminderIntervalHours > 0 && dailySlots.length > 0 ? (
                    <View style={styles.schedulePreviewWrap}>
                      <Text style={styles.schedulePreviewText}>
                        {dailySlots.length <= 4
                          ? `Reminds at ${dailySlots.map((slot) => formatReminderTime(slot.hhmm)).join(', ')}`
                          : `${dailySlots.length} reminders · ${formatReminderTime(dailySlots[0].hhmm)} – ${formatReminderTime(dailySlots[dailySlots.length - 1].hhmm)}`}
                      </Text>
                      {dailySlots.length < targetCount ? (
                        <Text style={styles.scheduleCutoffHint}>
                          {`${dailySlots.length} of ${targetCount} fit before midnight — pick an earlier start time`}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {reminderEnabled && isWeekly ? (
                <View style={styles.reminderDetailCard}>
                  <View style={styles.reminderDetailHeader}>
                    <Text style={styles.reminderDetailLabel}>Remind on</Text>
                    <Text style={[styles.reminderDetailSummary, { color: readableColor }]}>
                      {formatReminderWeekdays(reminderWeekdays, weekStart)}
                    </Text>
                  </View>

                  <View style={styles.weekdayRow}>
                    {orderedWeekdays.map((day) => {
                      const meta = WEEKDAY_META[day];
                      const selected = reminderWeekdays.includes(day);
                      return (
                        <Pressable
                          key={day}
                          accessibilityRole="button"
                          accessibilityLabel={meta.full}
                          accessibilityState={{ selected }}
                          onPress={() => handleToggleWeekday(day)}
                          style={({ pressed }) => [
                            styles.weekdayPill,
                            selected && { backgroundColor: color, borderColor: color },
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.weekdayPillText,
                              selected && styles.goalTextActive,
                            ]}
                          >
                            {meta.letter}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          </ScrollView>
        )}

        <View style={styles.footer}>
          <View style={styles.swatches}>
            {HABIT_SWATCHES.map((swatch) => {
              const selected = color === swatch;
              return (
                <Pressable
                  key={swatch}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${swatch} accent color`}
                  accessibilityState={{ selected }}
                  hitSlop={4}
                  onPress={() => {
                    haptics.selection();
                    setColor(swatch);
                  }}
                  style={({ pressed }) => [
                    styles.swatch,
                    {
                      backgroundColor: swatch,
                      borderColor: selected ? palette.selectionBorder : palette.swatchBorder,
                    },
                    pressed && styles.pressed,
                  ]}
                />
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Saving habit' : 'Save habit'}
            disabled={busy || loading}
            onPress={() => void handleSave()}
            style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, (busy || loading) && styles.disabled]}
          >
            <Text style={styles.saveButtonText}>{busy ? 'Saving…' : 'Save'}</Text>
          </Pressable>
        </View>
      </View>

      <ReminderTimeModal
        visible={reminderModalOpen}
        title={
          isMultiDaily && reminderIntervalHours > 0
            ? 'First Reminder Time'
            : isWeekly
              ? 'Weekly Reminder Time'
              : 'Habit Reminder Time'
        }
        subtitle={
          isMultiDaily && reminderIntervalHours > 0
            ? `Starts at this time and repeats every ${reminderIntervalHours} ${reminderIntervalHours === 1 ? 'hour' : 'hours'}.`
            : isWeekly
              ? `Reminder time on ${formatReminderWeekdays(reminderWeekdays, weekStart)}.`
              : title.trim()
                ? `Get a daily reminder for "${title.trim()}".`
                : 'Choose when you want to be reminded for this habit.'
        }
        value={reminderTime}
        accentColor={color}
        onSave={(nextTime) => {
          hasCustomReminderTimeRef.current = true;
          setReminderTime(normalizeReminderTime(nextTime));
        }}
        onClose={() => setReminderModalOpen(false)}
      />
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.sheetBackdropSoft,
    },
    sheet: {
      width: '100%',
      backgroundColor: palette.sheetBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: palette.borderCard,
      paddingHorizontal: 20,
      paddingTop: 10,
      gap: 12,
      boxShadow: palette.sheetShadow,
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: palette.sheetHandle,
      marginBottom: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    formScroll: {
      flex: 1,
    },
    formContent: {
      flexGrow: 1,
      gap: 12,
      paddingBottom: 6,
    },
    titleInput: {
      color: palette.textPrimary,
      fontSize: 15,
      fontFamily: fonts.semibold,
      backgroundColor: palette.cardNested,
      borderRadius: 15,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    descriptionInput: {
      minHeight: 74,
      color: palette.textPrimary,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: fonts.regular,
      backgroundColor: palette.cardNested,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    goalSection: {
      gap: 10,
    },
    goalHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontFamily: fonts.medium,
    },
    goalSummary: {
      fontSize: 12,
      fontFamily: fonts.semibold,
    },
    periodSegment: {
      flexDirection: 'row',
      padding: 4,
      gap: 4,
      borderRadius: 14,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
    },
    periodButton: {
      flex: 1,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    periodLabel: {
      color: palette.textMuted,
      fontSize: 13,
      fontFamily: fonts.medium,
    },
    periodLabelActive: {
      color: '#111111',
      fontFamily: fonts.bold,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 6,
      paddingVertical: 6,
      borderRadius: 15,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
    },
    stepperButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: palette.controlBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepperValueWrap: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
    },
    stepperCount: {
      color: palette.text,
      fontSize: 20,
      fontFamily: fonts.bold,
      fontVariant: ['tabular-nums'],
    },
    stepperUnit: {
      color: palette.textMuted,
      fontSize: 13,
      fontFamily: fonts.medium,
    },
    goalRow: {
      flexDirection: 'row',
      gap: 7,
    },
    goalPill: {
      flex: 1,
      height: 36,
      borderRadius: 12,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    goalText: {
      color: palette.textSecondary,
      fontSize: 13,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    goalTextActive: {
      color: '#111111',
    },
    reminderSection: {
      gap: 8,
    },
    reminderRow: {
      minHeight: 52,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 15,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    reminderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flexShrink: 1,
    },
    reminderLabel: {
      color: palette.textPrimary,
      fontSize: 14.5,
      fontFamily: fonts.medium,
    },
    reminderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    timePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      height: 30,
      borderRadius: 999,
      backgroundColor: palette.controlBg,
    },
    timePillText: {
      fontSize: 13,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    switchTrack: {
      width: 46,
      height: 28,
      borderRadius: 14,
      backgroundColor: palette.switchTrackOff,
      padding: 2,
      justifyContent: 'center',
    },
    switchThumb: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: palette.switchThumb,
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.25)',
    },
    switchThumbOn: {
      alignSelf: 'flex-end',
    },
    reminderDetailCard: {
      padding: 12,
      borderRadius: 15,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      gap: 10,
    },
    reminderDetailHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    reminderDetailLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontFamily: fonts.medium,
    },
    reminderDetailSummary: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      flexShrink: 1,
      textAlign: 'right',
    },
    intervalStepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
      paddingVertical: 4,
      borderRadius: 13,
      backgroundColor: palette.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
    },
    smallStepperButton: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: palette.controlBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    intervalStepperValue: {
      color: palette.text,
      fontSize: 17,
      fontFamily: fonts.bold,
      fontVariant: ['tabular-nums'],
    },
    intervalPresetRow: {
      flexDirection: 'row',
      gap: 6,
    },
    intervalPill: {
      flex: 1,
      height: 32,
      borderRadius: 10,
      backgroundColor: palette.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    intervalPillText: {
      color: palette.textSecondary,
      fontSize: 12,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    schedulePreviewWrap: {
      gap: 3,
    },
    schedulePreviewText: {
      color: palette.textSecondary,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: fonts.regular,
    },
    scheduleCutoffHint: {
      color: palette.textMuted,
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fonts.regular,
    },
    weekdayRow: {
      flexDirection: 'row',
      gap: 6,
    },
    weekdayPill: {
      flex: 1,
      height: 36,
      borderRadius: 11,
      backgroundColor: palette.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekdayPillText: {
      color: palette.textSecondary,
      fontSize: 12.5,
      fontFamily: fonts.semibold,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingTop: 2,
    },
    swatches: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    swatch: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 2,
    },
    saveButton: {
      height: 42,
      paddingHorizontal: 22,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveButtonText: {
      color: palette.primaryButtonText,
      fontSize: 14,
      fontFamily: fonts.bold,
    },
    pressed: {
      opacity: 0.74,
    },
    disabled: {
      opacity: 0.4,
    },
  });
}
