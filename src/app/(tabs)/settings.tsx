import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MascotPickerModal } from '@/components/mascot-picker-modal';
import { UserNameModal } from '@/components/user-name-modal';
import { WidgetPreviewModal } from '@/components/widget-preview-modal';
import {
  DEFAULT_MASCOT_ID,
  DEFAULT_USER_NAME,
  getMascot,
} from '@/constants/mascots';
import { getSetting, resetDatabase, setSetting } from '@/db/habits';
import { fonts } from '@/theme/fonts';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import type { AppIconChange } from '@hzblj/expo-app-icons';

type AppearanceMode = 'system' | 'light' | 'dark';
type WeekStartDay = 'Monday' | 'Sunday';

const APPEARANCE_OPTIONS: { id: AppearanceMode; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const WEEK_START_OPTIONS: WeekStartDay[] = ['Monday', 'Sunday'];

function SettingsSwitch({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      style={[styles.switchTrack, value && styles.switchTrackOn]}
    >
      <View style={[styles.switchThumb, value && styles.switchThumbOn]} />
    </Pressable>
  );
}

function PhoneMockup({ variant }: { variant: 'light' | 'dark' }) {
  const isLight = variant === 'light';
  return (
    <View style={[styles.mockupCanvas, isLight ? styles.mockupCanvasLight : styles.mockupCanvasDark]}>
      <View style={[styles.mockupPhone, isLight ? styles.mockupPhoneLight : styles.mockupPhoneDark]}>
        <View style={[styles.mockupNotch, isLight ? styles.mockupNotchLight : styles.mockupNotchDark]} />
        <View style={[styles.mockupPill, isLight ? styles.mockupBarLight : styles.mockupBarDark]} />
        <View style={[styles.mockupLine, isLight ? styles.mockupBarLight : styles.mockupBarDark]} />
        <View style={[styles.mockupBlock, isLight ? styles.mockupBlockLight : styles.mockupBlockDark]} />
      </View>
    </View>
  );
}

function AppearancePreviewCard({
  mode,
  label,
  selected,
  onPress,
}: {
  mode: AppearanceMode;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} appearance`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.appearanceOption, pressed && styles.pressed]}
    >
      <View style={[styles.previewRing, selected && styles.previewRingSelected]}>
        <View style={styles.previewBox}>
          {mode === 'system' ? (
            <View style={styles.splitPreview}>
              <View style={styles.splitHalf}>
                <View style={styles.splitInnerLeft}>
                  <PhoneMockup variant="light" />
                </View>
              </View>
              <View style={styles.splitHalf}>
                <View style={styles.splitInnerRight}>
                  <PhoneMockup variant="dark" />
                </View>
              </View>
            </View>
          ) : (
            <PhoneMockup variant={mode} />
          )}

          {selected ? <View style={styles.selectedDot} /> : null}
        </View>
      </View>

      <Text style={[styles.appearanceLabel, selected && styles.appearanceLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function Settings() {
  const insets = useSafeAreaInsets();
  const [userName, setUserName] = useState(DEFAULT_USER_NAME);
  const [mascotId, setMascotId] = useState(DEFAULT_MASCOT_ID);
  const [appearance, setAppearance] = useState<AppearanceMode>('dark');
  const [reminders, setReminders] = useState(true);
  const [weekStart, setWeekStart] = useState<WeekStartDay>('Monday');
  const [haptics, setHaptics] = useState(false);

  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [mascotModalOpen, setMascotModalOpen] = useState(false);
  const [iconChangeStatus, setIconChangeStatus] = useState<AppIconChange | null>(null);
  const [weekStartModalOpen, setWeekStartModalOpen] = useState(false);
  const [widgetPreviewOpen, setWidgetPreviewOpen] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const [
        storedName,
        storedMascot,
        storedAppearance,
        storedReminders,
        storedWeekStart,
        storedHaptics,
      ] = await Promise.all([
        getSetting('userName', DEFAULT_USER_NAME),
        getSetting('mascot', DEFAULT_MASCOT_ID),
        getSetting('appearance', 'dark'),
        getSetting('reminders', 'On'),
        getSetting('weekStart', 'Monday'),
        getSetting('haptics', 'Off'),
      ]);

      setUserName(storedName.trim() || DEFAULT_USER_NAME);
      setMascotId(storedMascot || DEFAULT_MASCOT_ID);
      if (
        storedAppearance === 'system' ||
        storedAppearance === 'light' ||
        storedAppearance === 'dark'
      ) {
        setAppearance(storedAppearance);
      }
      setReminders(storedReminders === 'On');
      setWeekStart(storedWeekStart === 'Sunday' ? 'Sunday' : 'Monday');
      setHaptics(storedHaptics === 'On');
    } catch {
      // Keep current state if local storage read fails transiently.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  const activeMascot = getMascot(mascotId);

  const handleSaveName = async (nextName: string) => {
    await setSetting('userName', nextName);
    setUserName(nextName);
  };

  const handleSelectMascot = async (nextMascotId: string) => {
    setMascotId(nextMascotId);
    await setSetting('mascot', nextMascotId);
    const status = await syncAppIconWithMascot(nextMascotId);
    setIconChangeStatus(status);
  };

  const handleSelectAppearance = async (mode: AppearanceMode) => {
    setAppearance(mode);
    await setSetting('appearance', mode);
  };

  const handleToggleReminders = async (enabled: boolean) => {
    setReminders(enabled);
    await setSetting('reminders', enabled ? 'On' : 'Off');
  };

  const handleToggleHaptics = async (enabled: boolean) => {
    setHaptics(enabled);
    await setSetting('haptics', enabled ? 'On' : 'Off');
  };

  const handleSelectWeekStart = async (day: WeekStartDay) => {
    setWeekStart(day);
    setWeekStartModalOpen(false);
    await setSetting('weekStart', day);
  };

  const handleExportData = () => {
    Alert.alert(
      'Export data',
      'Exporting your habits and check-in history will be available in a future update.',
    );
  };

  const handleBackupAndRestore = () => {
    Alert.alert(
      'Backup & restore',
      'Cloud backup and restore will be available in a future update. You can also reset your local data below.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset local data',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Reset all data?',
              'This permanently removes all habits, logs, notes, and preferences.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Reset',
                  style: 'destructive',
                  onPress: async () => {
                    await resetDatabase();
                    await syncAppIconWithMascot(DEFAULT_MASCOT_ID);
                    await loadSettings();
                    Alert.alert('Data cleared', 'All local habits and settings have been reset.');
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  const handleNotificationsPress = () => {
    Alert.alert(
      'Notifications',
      reminders
        ? 'Daily reminders are currently enabled.'
        : 'Daily reminders are currently turned off.',
      [
        { text: 'Close', style: 'cancel' },
        {
          text: reminders ? 'Turn Off' : 'Turn On',
          onPress: () => void handleToggleReminders(!reminders),
        },
      ],
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top + 10, 26),
            paddingBottom: Math.max(insets.bottom + 116, 134),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.appearanceCard}>
            <View style={styles.appearanceGrid}>
              {APPEARANCE_OPTIONS.map((option) => (
                <AppearancePreviewCard
                  key={option.id}
                  mode={option.id}
                  label={option.label}
                  selected={appearance === option.id}
                  onPress={() => void handleSelectAppearance(option.id)}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User</Text>
          <View style={styles.groupCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Change display name, currently ${userName}`}
              onPress={() => setNameModalOpen(true)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="person" size={19} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Name</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue} numberOfLines={1}>
                  {userName}
                </Text>
                <Feather name="chevron-right" size={18} color="#636366" />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Change mascot, currently ${activeMascot.label}`}
              onPress={() => setMascotModalOpen(true)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="happy" size={20} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Mascot</Text>
              </View>
              <View style={styles.rowRight}>
                <View style={styles.mascotPreviewPill}>
                  <Image
                    source={activeMascot.source}
                    contentFit="contain"
                    style={styles.mascotThumb}
                  />
                </View>
                <Text style={styles.rowValue}>{activeMascot.label}</Text>
                <Feather name="chevron-right" size={18} color="#636366" />
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Habit Preferences</Text>
          <View style={styles.groupCard}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="notifications" size={20} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Daily reminders</Text>
              </View>
              <SettingsSwitch
                value={reminders}
                onValueChange={(next) => void handleToggleReminders(next)}
                accessibilityLabel="Toggle daily reminders"
              />
            </View>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Start of week, currently ${weekStart}`}
              onPress={() => setWeekStartModalOpen(true)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="calendar" size={19} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Start of week</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{weekStart}</Text>
                <Feather name="chevron-right" size={18} color="#636366" />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <MaterialCommunityIcons name="auto-fix" size={20} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Haptic feedback</Text>
              </View>
              <SettingsSwitch
                value={haptics}
                onValueChange={(next) => void handleToggleHaptics(next)}
                accessibilityLabel="Toggle haptic feedback"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Widgets</Text>
          <View style={styles.groupCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Preview Home Screen Widget"
              onPress={() => setWidgetPreviewOpen(true)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="grid" size={19} color="#f5f5f7" />
                </View>
                <Text style={styles.rowLabel}>Home Screen Widgets</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue} numberOfLines={1}>
                  2 widgets
                </Text>
                <Feather name="chevron-right" size={18} color="#636366" />
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Storage</Text>
          <View style={styles.groupCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export data"
              onPress={handleExportData}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <Text style={styles.rowLabel}>Export data</Text>
              <Feather name="chevron-right" size={18} color="#636366" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Backup and restore"
              onPress={handleBackupAndRestore}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <Text style={styles.rowLabel}>Backup & restore</Text>
              <Feather name="chevron-right" size={18} color="#636366" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              onPress={handleNotificationsPress}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <Text style={styles.rowLabel}>Notifications</Text>
              <Feather name="chevron-right" size={18} color="#636366" />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <UserNameModal
        visible={nameModalOpen}
        currentName={userName}
        onSave={handleSaveName}
        onClose={() => setNameModalOpen(false)}
      />

      <MascotPickerModal
        visible={mascotModalOpen}
        selectedMascotId={mascotId}
        iconChangeStatus={iconChangeStatus}
        onSelect={handleSelectMascot}
        onClose={() => {
          setMascotModalOpen(false);
          setIconChangeStatus(null);
        }}
      />

      <WidgetPreviewModal
        visible={widgetPreviewOpen}
        onClose={() => setWidgetPreviewOpen(false)}
      />

      <Modal
        visible={weekStartModalOpen}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setWeekStartModalOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close start of week picker"
            onPress={() => setWeekStartModalOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: Math.max(insets.bottom + 18, 24) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Start of week</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setWeekStartModalOpen(false)}
                style={({ pressed }) => [styles.sheetCloseBtn, pressed && styles.pressed]}
              >
                <Feather name="x" size={18} color="#dddddd" />
              </Pressable>
            </View>
            <View style={styles.sheetOptions}>
              {WEEK_START_OPTIONS.map((day) => {
                const selected = weekStart === day;
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={day}
                    accessibilityState={{ selected }}
                    onPress={() => void handleSelectWeekStart(day)}
                    style={({ pressed }) => [
                      styles.sheetOptionRow,
                      selected && styles.sheetOptionRowSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sheetOptionText,
                        selected && styles.sheetOptionTextSelected,
                      ]}
                    >
                      {day}
                    </Text>
                    {selected ? <View style={styles.sheetOptionDot} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    paddingHorizontal: 18,
    gap: 24,
  },
  header: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontFamily: fonts.semibold,
    letterSpacing: -0.3,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: '#f5f5f7',
    fontSize: 20,
    fontFamily: fonts.semibold,
    letterSpacing: -0.3,
    paddingLeft: 2,
  },
  appearanceCard: {
    backgroundColor: '#141416',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 14,
  },
  appearanceGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  appearanceOption: {
    flex: 1,
    alignItems: 'center',
    gap: 9,
  },
  previewRing: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    padding: 3,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  previewRingSelected: {
    borderColor: '#ffffff',
  },
  previewBox: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  splitPreview: {
    flex: 1,
    flexDirection: 'row',
  },
  splitHalf: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  splitInnerLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '200%',
  },
  splitInnerRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '200%',
  },
  mockupCanvas: {
    flex: 1,
    paddingTop: 15,
    paddingHorizontal: 11,
  },
  mockupCanvasLight: {
    backgroundColor: '#EAEAEF',
  },
  mockupCanvasDark: {
    backgroundColor: '#242428',
  },
  mockupPhone: {
    flex: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingTop: 7,
    paddingHorizontal: 8,
    gap: 6,
    overflow: 'hidden',
  },
  mockupPhoneLight: {
    backgroundColor: '#FFFFFF',
  },
  mockupPhoneDark: {
    backgroundColor: '#161619',
  },
  mockupNotch: {
    alignSelf: 'center',
    width: '36%',
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
  },
  mockupNotchLight: {
    backgroundColor: '#1C1C1E',
  },
  mockupNotchDark: {
    backgroundColor: '#09090B',
  },
  mockupPill: {
    width: '66%',
    height: 8,
    borderRadius: 4,
    alignSelf: 'center',
  },
  mockupLine: {
    width: '48%',
    height: 5,
    borderRadius: 2.5,
  },
  mockupBlock: {
    flex: 1,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    marginTop: 2,
  },
  mockupBarLight: {
    backgroundColor: '#E5E5EA',
  },
  mockupBarDark: {
    backgroundColor: '#2A2A2E',
  },
  mockupBlockLight: {
    backgroundColor: '#F2F2F7',
  },
  mockupBlockDark: {
    backgroundColor: '#202024',
  },
  selectedDot: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ffffff',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.28)',
  },
  appearanceLabel: {
    color: '#8e8e93',
    fontSize: 14,
    fontFamily: fonts.medium,
  },
  appearanceLabelSelected: {
    color: '#f5f5f7',
    fontFamily: fonts.semibold,
  },
  groupCard: {
    backgroundColor: '#141416',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    flexShrink: 1,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    color: '#f5f5f7',
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '52%',
  },
  rowValue: {
    color: '#8e8e93',
    fontSize: 16,
    fontFamily: fonts.regular,
    flexShrink: 1,
  },
  mascotPreviewPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#222226',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mascotThumb: {
    width: 26,
    height: 26,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
  },
  switchTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#39393D',
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#34C759',
  },
  switchThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ffffff',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  pressed: {
    opacity: 0.75,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
  },
  sheetContainer: {
    width: '100%',
    backgroundColor: '#141416',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: '#ffffff',
    fontSize: 19,
    fontFamily: fonts.bold,
  },
  sheetCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#232326',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptions: {
    gap: 8,
  },
  sheetOptionRow: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#1c1c1f',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetOptionRowSelected: {
    borderColor: '#ffffff',
    backgroundColor: '#252529',
  },
  sheetOptionText: {
    color: '#d1d1d6',
    fontSize: 16,
    fontFamily: fonts.medium,
  },
  sheetOptionTextSelected: {
    color: '#ffffff',
    fontFamily: fonts.semibold,
  },
  sheetOptionDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#ffffff',
  },
});
