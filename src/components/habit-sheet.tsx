import { TargetPeriod, deleteHabit, getHabit, saveHabit } from '@/db/habits';
import {
  ACCENT_COLORS,
  getReadableAccent,
  type AppThemePalette,
} from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { TARGET_MAX_BY_PERIOD, formatHabitFrequency, getHabitTarget } from '@/utils/habit-progress';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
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
  const [loading, setLoading] = useState(isEditing);
  const [busy, setBusy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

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
          setTitle(habit.title);
          setDescription(habit.description);
          setColor(habit.color || ACCENT_COLORS.pink);
          setTargetPeriod(target.period);
          setTargetCount(target.count);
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

  const handleSelectPeriod = (nextPeriod: TargetPeriod) => {
    const meta = PERIOD_OPTIONS.find((option) => option.value === nextPeriod) ?? PERIOD_OPTIONS[0];
    setTargetPeriod(nextPeriod);
    setTargetCount((current) => Math.min(meta.max, Math.max(1, current)));
  };

  const adjustCount = (delta: number) => {
    setTargetCount((current) => Math.min(activePeriodMeta.max, Math.max(1, current + delta)));
  };

  const handleClose = () => {
    Keyboard.dismiss();
    router.back();
  };

  const handleSave = async () => {
    if (!title.trim()) {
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
        },
        habitId,
      );
      Keyboard.dismiss();
      router.back();
    } catch (cause) {
      Alert.alert('Could not save habit', String(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!habitId) return;
    Alert.alert('Delete habit?', 'This also removes its check-in history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteHabit(habitId);
            Keyboard.dismiss();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/habits');
            }
          } catch (cause) {
            Alert.alert('Could not delete habit', String(cause));
            setBusy(false);
          }
        },
      },
    ]);
  };

  const preferredHeight = Math.max(470, Math.min(620, Math.round(screenHeight * 0.66)));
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
                      onPress={() => setTargetCount(preset)}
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
                  onPress={() => setColor(swatch)}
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
