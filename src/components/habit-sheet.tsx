import React, { useEffect, useState } from 'react';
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
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteHabit, getHabit, saveHabit } from '@/db/habits';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

const HABIT_SWATCHES = [colors.pink, colors.green, colors.blue, colors.yellow, colors.purple];
const WEEKLY_GOALS = [1, 2, 3, 4, 5, 6, 7];

type HabitSheetProps = {
  habitId?: string;
};

export function HabitSheet({ habitId }: HabitSheetProps) {
  const isEditing = Boolean(habitId);
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(colors.pink);
  const [targetPerWeek, setTargetPerWeek] = useState(3);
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
          setTitle(habit.title);
          setDescription(habit.description);
          setColor(habit.color || colors.pink);
          setTargetPerWeek(Math.min(7, Math.max(1, habit.target_per_week || 3)));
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
      await saveHabit({ title, description, color, target_per_week: targetPerWeek }, habitId);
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

  const preferredHeight = Math.max(430, Math.min(580, Math.round(screenHeight * 0.62)));
  const maxHeightAboveKeyboard = Math.max(300, screenHeight - keyboardHeight - insets.top - 16);
  const sheetHeight = Math.min(preferredHeight, maxHeightAboveKeyboard);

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
                <Feather name="trash-2" size={17} color="#ff6577" />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={handleClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color="#dddddd" />
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.green} />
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
              placeholderTextColor="#737378"
              style={styles.titleInput}
              returnKeyType="next"
            />

            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Description (optional)"
              placeholderTextColor="#737378"
              multiline
              textAlignVertical="top"
              style={styles.descriptionInput}
            />

            <View style={styles.goalSection}>
              <Text style={styles.sectionLabel}>Weekly goal</Text>
              <View style={styles.goalRow}>
                {WEEKLY_GOALS.map((days) => {
                  const selected = targetPerWeek === days;
                  return (
                    <Pressable
                      key={days}
                      accessibilityRole="button"
                      accessibilityLabel={`${days} ${days === 1 ? 'day' : 'days'} per week`}
                      accessibilityState={{ selected }}
                      onPress={() => setTargetPerWeek(days)}
                      style={({ pressed }) => [
                        styles.goalPill,
                        selected && { backgroundColor: color, borderColor: color },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.goalText, selected && styles.goalTextActive]}>{days}</Text>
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
                  onPress={() => setColor(swatch)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: swatch,
                      borderColor: selected ? '#ffffff' : 'rgba(255, 255, 255, 0.14)',
                    },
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  sheet: {
    width: '100%',
    backgroundColor: '#141416',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
    boxShadow: '0 -12px 40px rgba(0, 0, 0, 0.65)',
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: '#ffffff',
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
    backgroundColor: '#232326',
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
    paddingBottom: 4,
  },
  titleInput: {
    color: '#f5f5f5',
    fontSize: 15,
    fontFamily: fonts.semibold,
    backgroundColor: '#1d1d20',
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  descriptionInput: {
    flex: 1,
    minHeight: 86,
    color: '#f5f5f5',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fonts.regular,
    backgroundColor: '#1d1d20',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  goalSection: {
    gap: 8,
  },
  sectionLabel: {
    color: '#9a9aa0',
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  goalRow: {
    flexDirection: 'row',
    gap: 7,
  },
  goalPill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#1d1d20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: {
    color: '#c8c8ce',
    fontSize: 14,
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
    gap: 9,
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  saveButton: {
    height: 42,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: '#111111',
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  pressed: {
    opacity: 0.74,
  },
  disabled: {
    opacity: 0.5,
  },
});
