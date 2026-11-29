import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';
import { formatReminderTime, parseReminderTime } from '@/utils/notifications';

const TIME_PRESETS = [
  { value: '08:00', label: '8:00 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '21:30', label: '9:30 PM' },
] as const;

type ReminderTimeModalProps = {
  visible: boolean;
  title?: string;
  subtitle?: string;
  value: string;
  accentColor?: string;
  onSave: (nextTime: string) => Promise<void> | void;
  onClose: () => void;
};

function toHHMM(hour24: number, minute: number): string {
  const safeHour = ((hour24 % 24) + 24) % 24;
  const safeMinute = ((minute % 60) + 60) % 60;
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

export function ReminderTimeModal({
  visible,
  title = 'Reminder Time',
  subtitle = 'Choose when you want to be nudged each day.',
  value,
  accentColor,
  onSave,
  onClose,
}: ReminderTimeModalProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const initialParsed = parseReminderTime(value);
  const [hour, setHour] = useState(initialParsed.hour);
  const [minute, setMinute] = useState(initialParsed.minute);
  const [busy, setBusy] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const parsed = parseReminderTime(value);
      setHour(parsed.hour);
      setMinute(parsed.minute);
      setBusy(false);
    }
  }

  const currentHHMM = toHHMM(hour, minute);
  const isPM = hour >= 12;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const activeAccent = accentColor || palette.green;

  const adjustHour = (delta: number) => {
    haptics.selection();
    setHour((prev) => {
      const next12 = ((prev % 12) + delta + 12) % 12;
      return prev >= 12 ? next12 + 12 : next12;
    });
  };

  const adjustMinute = (delta: number) => {
    haptics.selection();
    setMinute((prev) => {
      const snapped = delta > 0 ? Math.floor(prev / 5) * 5 + 5 : Math.ceil(prev / 5) * 5 - 5;
      return ((snapped % 60) + 60) % 60;
    });
  };

  const setMeridiem = (nextPM: boolean) => {
    if (nextPM === isPM) return;
    haptics.selection();
    setHour((prev) => (nextPM ? (prev % 12) + 12 : prev % 12));
  };

  const selectPreset = (presetValue: string) => {
    haptics.selection();
    const parsed = parseReminderTime(presetValue);
    setHour(parsed.hour);
    setMinute(parsed.minute);
  };

  const handleSave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onSave(currentHHMM);
      haptics.success();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close reminder time picker"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 18, 24) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color={palette.iconMuted} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.previewCard}>
            <Text style={styles.previewTime}>{formatReminderTime(currentHHMM)}</Text>
            <View style={styles.meridiemSegment}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="AM"
                accessibilityState={{ selected: !isPM }}
                onPress={() => setMeridiem(false)}
                style={[
                  styles.meridiemBtn,
                  !isPM && { backgroundColor: activeAccent },
                ]}
              >
                <Text style={[styles.meridiemText, !isPM && styles.meridiemTextActive]}>
                  AM
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="PM"
                accessibilityState={{ selected: isPM }}
                onPress={() => setMeridiem(true)}
                style={[
                  styles.meridiemBtn,
                  isPM && { backgroundColor: activeAccent },
                ]}
              >
                <Text style={[styles.meridiemText, isPM && styles.meridiemTextActive]}>
                  PM
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.stepperGrid}>
            <View style={styles.stepperCard}>
              <Text style={styles.stepperLabel}>Hour</Text>
              <View style={styles.stepperControls}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease hour"
                  onPress={() => adjustHour(-1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
                >
                  <Feather name="minus" size={17} color={palette.icon} />
                </Pressable>
                <Text style={styles.stepperValue}>{String(hour12).padStart(2, '0')}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase hour"
                  onPress={() => adjustHour(1)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
                >
                  <Feather name="plus" size={17} color={palette.icon} />
                </Pressable>
              </View>
            </View>

            <View style={styles.stepperCard}>
              <Text style={styles.stepperLabel}>Minute</Text>
              <View style={styles.stepperControls}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease minute"
                  onPress={() => adjustMinute(-5)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
                >
                  <Feather name="minus" size={17} color={palette.icon} />
                </Pressable>
                <Text style={styles.stepperValue}>{String(minute).padStart(2, '0')}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase minute"
                  onPress={() => adjustMinute(5)}
                  style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
                >
                  <Feather name="plus" size={17} color={palette.icon} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.presetsWrap}>
            {TIME_PRESETS.map((preset) => {
              const selected = currentHHMM === preset.value;
              return (
                <Pressable
                  key={preset.value}
                  accessibilityRole="button"
                  accessibilityLabel={`Set reminder to ${preset.label}`}
                  accessibilityState={{ selected }}
                  onPress={() => selectPreset(preset.value)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    selected && { backgroundColor: activeAccent, borderColor: activeAccent },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      selected && styles.presetChipTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              onPress={onClose}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save reminder time"
              disabled={busy}
              onPress={() => void handleSave()}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <Text style={styles.saveButtonText}>{busy ? 'Saving…' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.sheetBackdrop,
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
      gap: 14,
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
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subtitle: {
      color: palette.textMuted,
      fontSize: 13.5,
      lineHeight: 19,
      fontFamily: fonts.regular,
      marginTop: -4,
    },
    previewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.cardNested,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    previewTime: {
      color: palette.text,
      fontSize: 30,
      fontFamily: fonts.bold,
      letterSpacing: -0.8,
      fontVariant: ['tabular-nums'],
    },
    meridiemSegment: {
      flexDirection: 'row',
      padding: 3,
      gap: 4,
      borderRadius: 12,
      backgroundColor: palette.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
    },
    meridiemBtn: {
      minWidth: 46,
      height: 34,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    meridiemText: {
      color: palette.textMuted,
      fontSize: 13,
      fontFamily: fonts.semibold,
    },
    meridiemTextActive: {
      color: '#111111',
      fontFamily: fonts.bold,
    },
    stepperGrid: {
      flexDirection: 'row',
      gap: 10,
    },
    stepperCard: {
      flex: 1,
      backgroundColor: palette.cardNested,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      padding: 10,
      gap: 8,
      alignItems: 'center',
    },
    stepperLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontFamily: fonts.medium,
    },
    stepperControls: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    stepperBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: palette.controlBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepperValue: {
      color: palette.text,
      fontSize: 20,
      fontFamily: fonts.bold,
      fontVariant: ['tabular-nums'],
    },
    presetsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    presetChip: {
      paddingHorizontal: 12,
      height: 34,
      borderRadius: 999,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetChipText: {
      color: palette.textSecondary,
      fontSize: 12.5,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    presetChipTextActive: {
      color: '#111111',
      fontFamily: fonts.bold,
    },
    footer: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 2,
    },
    cancelButton: {
      flex: 1,
      height: 46,
      borderRadius: 999,
      backgroundColor: palette.controlBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      color: palette.textPrimary,
      fontSize: 15,
      fontFamily: fonts.semibold,
    },
    saveButton: {
      flex: 1,
      height: 46,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveButtonText: {
      color: palette.primaryButtonText,
      fontSize: 15,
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
