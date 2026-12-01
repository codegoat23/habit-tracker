import { useAuth } from '@/auth/auth-provider';
import { AuthModal } from '@/components/auth-modal';
import { MascotPickerModal } from '@/components/mascot-picker-modal';
import { ReminderTimeModal } from '@/components/reminder-time-modal';
import { UserNameModal } from '@/components/user-name-modal';
import { WidgetPreviewModal } from '@/components/widget-preview-modal';
import {
  DEFAULT_MASCOT_ID,
  DEFAULT_USER_NAME,
  getMascot,
} from '@/constants/mascots';
import {
  DEFAULT_REMINDER_TIME,
  getSetting,
  listHabits,
  normalizeReminderTime,
  onDatabaseMutation,
  resetDatabase,
  setSetting,
} from '@/db/habits';
import type { AppThemePalette, AppearanceMode } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import {
  DEFAULT_HAPTICS_SETTING,
  HAPTICS_SETTING_KEY,
  haptics,
  setHapticsEnabledCache,
} from '@/utils/haptics';
import {
  DEFAULT_REMINDERS_SETTING,
  REMINDERS_SETTING_KEY,
  REMINDER_TIME_SETTING_KEY,
  cancelAllHabitReminders,
  formatReminderTime,
  getNotificationPermissionStatus,
  isNotificationsSupported,
  requestNotificationPermission,
  sendTestNotification,
  syncScheduledNotifications,
  type NotificationPermissionState,
} from '@/utils/notifications';
import { syncAllWidgets } from '@/widgets/widget-sync';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { AppIconChange } from '@hzblj/expo-app-icons';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type WeekStartDay = 'Monday' | 'Sunday';
type SettingsStyles = ReturnType<typeof createStyles>;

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
  styles,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  styles: SettingsStyles;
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

function PhoneMockup({
  variant,
  styles,
}: {
  variant: 'light' | 'dark';
  styles: SettingsStyles;
}) {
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
  styles,
}: {
  mode: AppearanceMode;
  label: string;
  selected: boolean;
  onPress: () => void;
  styles: SettingsStyles;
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
                  <PhoneMockup variant="light" styles={styles} />
                </View>
              </View>
              <View style={styles.splitHalf}>
                <View style={styles.splitInnerRight}>
                  <PhoneMockup variant="dark" styles={styles} />
                </View>
              </View>
            </View>
          ) : (
            <PhoneMockup variant={mode} styles={styles} />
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
  const { mode: appearance, setAppearanceMode, palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const {
    isConfigured: supabaseConfigured,
    user,
    authLoading,
    signOut,
  } = useAuth();

  const [userName, setUserName] = useState(DEFAULT_USER_NAME);
  const [mascotId, setMascotId] = useState(DEFAULT_MASCOT_ID);
  const [reminders, setReminders] = useState(false);
  const [reminderTime, setReminderTime] = useState(DEFAULT_REMINDER_TIME);
  const [habitReminderCount, setHabitReminderCount] = useState(0);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermissionState>('undetermined');
  const [testingNotification, setTestingNotification] = useState(false);
  const [weekStart, setWeekStart] = useState<WeekStartDay>('Monday');
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [mascotModalOpen, setMascotModalOpen] = useState(false);
  const [iconChangeStatus, setIconChangeStatus] = useState<AppIconChange | null>(null);
  const [reminderTimeModalOpen, setReminderTimeModalOpen] = useState(false);
  const [weekStartModalOpen, setWeekStartModalOpen] = useState(false);
  const [widgetPreviewOpen, setWidgetPreviewOpen] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const [
        storedName,
        storedMascot,
        storedReminders,
        storedReminderTime,
        storedWeekStart,
        storedHaptics,
        activeHabits,
        permStatus,
      ] = await Promise.all([
        getSetting('userName', DEFAULT_USER_NAME),
        getSetting('mascot', DEFAULT_MASCOT_ID),
        getSetting(REMINDERS_SETTING_KEY, DEFAULT_REMINDERS_SETTING),
        getSetting(REMINDER_TIME_SETTING_KEY, DEFAULT_REMINDER_TIME),
        getSetting('weekStart', 'Monday'),
        getSetting(HAPTICS_SETTING_KEY, DEFAULT_HAPTICS_SETTING),
        listHabits(false),
        getNotificationPermissionStatus(),
      ]);

      const nextHaptics = storedHaptics !== 'Off';
      setUserName(storedName.trim() || DEFAULT_USER_NAME);
      setMascotId(storedMascot || DEFAULT_MASCOT_ID);
      setReminders(storedReminders === 'On');
      setReminderTime(normalizeReminderTime(storedReminderTime));
      setHabitReminderCount(activeHabits.filter((habit) => Boolean(habit.reminder_enabled)).length);
      setPermissionStatus(permStatus);
      setWeekStart(storedWeekStart === 'Sunday' ? 'Sunday' : 'Monday');
      setHapticsEnabled(nextHaptics);
      setHapticsEnabledCache(nextHaptics);
    } catch {
      // Keep current state if local storage read fails transiently.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  useEffect(() => {
    return onDatabaseMutation((source) => {
      if (source === 'sync' || source === 'reset') {
        void loadSettings();
      }
    });
  }, [loadSettings]);

  const activeMascot = getMascot(mascotId);

  const promptOpenNotificationSettings = () => {
    Alert.alert(
      'Notifications disabled',
      'Enable notifications in your device settings to receive habit reminders.',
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
  };

  const handleSaveName = async (nextName: string) => {
    await setSetting('userName', nextName);
    setUserName(nextName);
  };

  const handleSelectMascot = async (nextMascotId: string) => {
    setMascotId(nextMascotId);
    await setSetting('mascot', nextMascotId);
    void syncAllWidgets().catch(() => {});
    const status = await syncAppIconWithMascot(nextMascotId);
    setIconChangeStatus(status);
  };

  const handleSelectAppearance = async (mode: AppearanceMode) => {
    haptics.selection();
    await setAppearanceMode(mode);
  };

  const handleToggleReminders = async (enabled: boolean) => {
    if (!enabled) {
      haptics.toggle(false);
      setReminders(false);
      await setSetting(REMINDERS_SETTING_KEY, 'Off');
      await syncScheduledNotifications();
      return;
    }

    if (!isNotificationsSupported()) {
      haptics.warning();
      Alert.alert('Unsupported platform', 'Local notification reminders are available on iOS and Android.');
      return;
    }

    const perm = await requestNotificationPermission();
    setPermissionStatus(perm.status);
    if (!perm.granted) {
      haptics.warning();
      setReminders(false);
      await setSetting(REMINDERS_SETTING_KEY, 'Off');
      if (!perm.canAskAgain) {
        promptOpenNotificationSettings();
      }
      return;
    }

    haptics.toggle(true);
    setReminders(true);
    await setSetting(REMINDERS_SETTING_KEY, 'On');
    await syncScheduledNotifications();
  };

  const handleSaveReminderTime = async (nextTime: string) => {
    const normalized = normalizeReminderTime(nextTime);
    setReminderTime(normalized);
    await setSetting(REMINDER_TIME_SETTING_KEY, normalized);
    await syncScheduledNotifications();
  };

  const handleSendTestNotification = async () => {
    if (testingNotification) return;
    if (!isNotificationsSupported()) {
      haptics.warning();
      Alert.alert('Unsupported platform', 'Local notifications are available on iOS and Android.');
      return;
    }
    setTestingNotification(true);
    haptics.light();
    try {
      const result = await sendTestNotification();
      const permStatus = await getNotificationPermissionStatus();
      setPermissionStatus(permStatus);
      if (!result.sent) {
        haptics.warning();
        if (!result.canAskAgain) {
          promptOpenNotificationSettings();
        } else {
          Alert.alert('Permission needed', 'Allow notifications to send a test reminder.');
        }
      } else {
        haptics.success();
      }
    } finally {
      setTestingNotification(false);
    }
  };

  const handleToggleHaptics = async (enabled: boolean) => {
    setHapticsEnabled(enabled);
    setHapticsEnabledCache(enabled);
    if (enabled) {
      haptics.toggle(true);
    }
    await setSetting(HAPTICS_SETTING_KEY, enabled ? 'On' : 'Off');
  };

  const handleSelectWeekStart = async (day: WeekStartDay) => {
    haptics.selection();
    setWeekStart(day);
    setWeekStartModalOpen(false);
    await setSetting('weekStart', day);
  };

  const handleSignOut = () => {
    haptics.light();
    Alert.alert(
      'Sign out',
      'Your local SQLite data can remain on this device for offline use, or be cleared if you are switching accounts.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out (keep local data)',
          onPress: () => {
            void signOut({ clearLocalData: false }).then(() => {
              haptics.success();
            });
          },
        },
        {
          text: 'Sign out & clear local data',
          style: 'destructive',
          onPress: () => {
            haptics.warning();
            Alert.alert(
              'Clear local data on sign out?',
              'This removes habits, check-ins, notes, and preferences from this device. Your synced cloud backup remains safe.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Sign out & clear',
                  style: 'destructive',
                  onPress: async () => {
                    await signOut({ clearLocalData: true });
                    await loadSettings();
                    haptics.success();
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  const handleExportData = () => {
    haptics.light();
    Alert.alert(
      'Export data',
      'Exporting your habits and check-in history will be available in a future update.',
    );
  };

  const handleResetLocalData = () => {
    haptics.warning();
    Alert.alert(
      'Reset local data?',
      user
        ? 'This signs you out and removes all habits, logs, notes, and preferences on this device. Your cloud backup will not be deleted.'
        : 'This permanently removes all local habits, logs, notes, and preferences.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            if (user) {
              await signOut({ clearLocalData: true });
            } else {
              await cancelAllHabitReminders();
              await resetDatabase();
              setHapticsEnabledCache(true);
              await syncAppIconWithMascot(DEFAULT_MASCOT_ID);
            }
            await loadSettings();
            haptics.success();
            Alert.alert('Data cleared', 'All local habits and settings have been reset.');
          },
        },
      ],
    );
  };

  const remindersSupported = isNotificationsSupported();
  const remindersSublabel =
    permissionStatus === 'denied' && (reminders || habitReminderCount > 0)
      ? 'Blocked in device settings'
      : habitReminderCount > 0
        ? `${habitReminderCount} habit ${habitReminderCount === 1 ? 'reminder' : 'reminders'} active`
        : null;
  const showTestNotificationRow =
    remindersSupported && (reminders || habitReminderCount > 0 || permissionStatus === 'granted');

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
                  styles={styles}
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
                  <Ionicons name="person" size={19} color={palette.icon} />
                </View>
                <Text style={styles.rowLabel}>Name</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue} numberOfLines={1}>
                  {userName}
                </Text>
                <Feather name="chevron-right" size={18} color={palette.chevron} />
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
                  <Ionicons name="happy" size={20} color={palette.icon} />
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
                <Feather name="chevron-right" size={18} color={palette.chevron} />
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
                  <Ionicons name="notifications" size={20} color={palette.icon} />
                </View>
                <View style={styles.rowLabelStack}>
                  <Text style={styles.rowLabel}>Daily reminders</Text>
                  {remindersSublabel ? (
                    <Text
                      style={[
                        styles.rowSublabel,
                        permissionStatus === 'denied' && styles.rowSublabelWarning,
                      ]}
                      numberOfLines={1}
                    >
                      {remindersSublabel}
                    </Text>
                  ) : null}
                </View>
              </View>
              <SettingsSwitch
                value={reminders}
                onValueChange={(next) => void handleToggleReminders(next)}
                accessibilityLabel="Toggle daily reminders"
                styles={styles}
              />
            </View>

            {reminders ? (
              <>
                <View style={styles.divider} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Daily reminder time, currently ${formatReminderTime(reminderTime)}`}
                  onPress={() => {
                    haptics.light();
                    setReminderTimeModalOpen(true);
                  }}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <View style={styles.rowLeft}>
                    <View style={styles.iconSlot}>
                      <Ionicons name="time" size={19} color={palette.icon} />
                    </View>
                    <Text style={styles.rowLabel}>Reminder time</Text>
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={styles.rowValue}>{formatReminderTime(reminderTime)}</Text>
                    <Feather name="chevron-right" size={18} color={palette.chevron} />
                  </View>
                </Pressable>
              </>
            ) : null}

            {showTestNotificationRow ? (
              <>
                <View style={styles.divider} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send test notification"
                  disabled={testingNotification}
                  onPress={() => void handleSendTestNotification()}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                    testingNotification && styles.pressed,
                  ]}
                >
                  <View style={styles.rowLeft}>
                    <View style={styles.iconSlot}>
                      <Ionicons name="paper-plane" size={18} color={palette.icon} />
                    </View>
                    <Text style={styles.rowLabel}>
                      {testingNotification ? 'Sending test…' : 'Send test notification'}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={palette.chevron} />
                </Pressable>
              </>
            ) : null}

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Start of week, currently ${weekStart}`}
              onPress={() => {
                haptics.light();
                setWeekStartModalOpen(true);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="calendar" size={19} color={palette.icon} />
                </View>
                <Text style={styles.rowLabel}>Start of week</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{weekStart}</Text>
                <Feather name="chevron-right" size={18} color={palette.chevron} />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.iconSlot}>
                  <Ionicons name="sparkles" size={19} color={palette.icon} />
                </View>
                <Text style={styles.rowLabel}>Haptic feedback</Text>
              </View>
              <SettingsSwitch
                value={hapticsEnabled}
                onValueChange={(next) => void handleToggleHaptics(next)}
                accessibilityLabel="Toggle haptic feedback"
                styles={styles}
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
                  <Ionicons name="grid" size={19} color={palette.icon} />
                </View>
                <Text style={styles.rowLabel}>Home Screen Widgets</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue} numberOfLines={1}>
                  2 widgets
                </Text>
                <Feather name="chevron-right" size={18} color={palette.chevron} />
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account & Cloud Sync</Text>
          {!supabaseConfigured ? (
            <View style={styles.groupCard}>
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    <Ionicons name="cloud-offline" size={19} color={palette.icon} />
                  </View>
                  <View style={styles.rowLabelStack}>
                    <Text style={styles.rowLabel}>Offline-only mode</Text>
                    <Text style={styles.rowSublabel}>
                      Add your Supabase keys in .env.local to enable cloud sync.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : authLoading ? (
            <View style={styles.groupCard}>
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    <ActivityIndicator size="small" color={palette.textMuted} />
                  </View>
                  <Text style={styles.rowLabel}>Checking account session…</Text>
                </View>
              </View>
            </View>
          ) : user ? (
            <View style={styles.groupCard}>
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    <Ionicons name="cloud-done" size={20} color={palette.icon} />
                  </View>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {user.email ?? 'Signed in'}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sign out"
                onPress={handleSignOut}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    <Ionicons name="log-out" size={19} color={palette.destructive} />
                  </View>
                  <Text style={[styles.rowLabel, styles.destructiveLabel]}>Sign out</Text>
                </View>
                <Feather name="chevron-right" size={18} color={palette.chevron} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.groupCard}>
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    <Ionicons name="sync" size={19} color={palette.icon} />
                  </View>
                  <Text style={styles.rowLabel}>Back up & sync across devices</Text>
                </View>
              </View>
              <View style={styles.syncButtonWrap}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign in or create account"
                  onPress={() => {
                    haptics.light();
                    setAuthModalOpen(true);
                  }}
                  style={({ pressed }) => [styles.syncPrimaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.syncPrimaryButtonText}>Sign in or create account</Text>
                </Pressable>
              </View>
            </View>
          )}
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
              <Feather name="chevron-right" size={18} color={palette.chevron} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset local data"
              onPress={handleResetLocalData}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <Text style={[styles.rowLabel, styles.destructiveLabel]}>Reset local data</Text>
              <Feather name="chevron-right" size={18} color={palette.chevron} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <AuthModal
        visible={authModalOpen}
        initialMode="signin"
        onClose={() => setAuthModalOpen(false)}
      />

      <UserNameModal
        visible={nameModalOpen}
        currentName={userName}
        onSave={handleSaveName}
        onClose={() => setNameModalOpen(false)}
      />

      <ReminderTimeModal
        visible={reminderTimeModalOpen}
        title="Daily Reminder Time"
        subtitle="We'll send one friendly check-in reminder at this time every day."
        value={reminderTime}
        onSave={handleSaveReminderTime}
        onClose={() => setReminderTimeModalOpen(false)}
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
                <Feather name="x" size={18} color={palette.iconMuted} />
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

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.bg,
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
      color: palette.text,
      fontSize: 22,
      fontFamily: fonts.semibold,
      letterSpacing: -0.3,
    },
    section: {
      gap: 10,
    },
    sectionTitle: {
      color: palette.textPrimary,
      fontSize: 20,
      fontFamily: fonts.semibold,
      letterSpacing: -0.3,
      paddingLeft: 2,
    },
    appearanceCard: {
      backgroundColor: palette.card,
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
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
      borderColor: palette.selectionBorder,
    },
    previewBox: {
      flex: 1,
      borderRadius: 14,
      overflow: 'hidden',
      position: 'relative',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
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
      backgroundColor: palette.selectedDotBg,
      borderWidth: 1.5,
      borderColor: palette.selectedDotBorder,
    },
    appearanceLabel: {
      color: palette.textMuted,
      fontSize: 14,
      fontFamily: fonts.medium,
    },
    appearanceLabelSelected: {
      color: palette.textPrimary,
      fontFamily: fonts.semibold,
    },
    groupCard: {
      backgroundColor: palette.card,
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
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
      backgroundColor: palette.surfacePressed,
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
    rowLabelStack: {
      flexShrink: 1,
      gap: 2,
    },
    rowLabel: {
      color: palette.textPrimary,
      fontSize: 16,
      fontFamily: fonts.regular,
    },
    rowSublabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontFamily: fonts.regular,
    },
    rowSublabelWarning: {
      color: palette.destructive,
    },
    rowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      maxWidth: '52%',
    },
    rowValue: {
      color: palette.textMuted,
      fontSize: 16,
      fontFamily: fonts.regular,
      flexShrink: 1,
    },
    mascotPreviewPill: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: palette.mascotPillBg,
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
      backgroundColor: palette.divider,
      marginHorizontal: 16,
    },
    switchTrack: {
      width: 50,
      height: 30,
      borderRadius: 15,
      backgroundColor: palette.switchTrackOff,
      padding: 2,
      justifyContent: 'center',
    },
    switchTrackOn: {
      backgroundColor: palette.switchTrackOn,
    },
    switchThumb: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: palette.switchThumb,
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.25)',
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
      backgroundColor: palette.sheetBackdrop,
    },
    sheetContainer: {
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
    sheetHandle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: palette.sheetHandle,
      marginBottom: 2,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    sheetCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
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
      backgroundColor: palette.cardElevated,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetOptionRowSelected: {
      borderColor: palette.selectionBorder,
      backgroundColor: palette.cardSelected,
    },
    sheetOptionText: {
      color: palette.textSecondary,
      fontSize: 16,
      fontFamily: fonts.medium,
    },
    sheetOptionTextSelected: {
      color: palette.text,
      fontFamily: fonts.semibold,
    },
    sheetOptionDot: {
      width: 9,
      height: 9,
      borderRadius: 4.5,
      backgroundColor: palette.selectionBorder,
    },
    syncButtonWrap: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      paddingTop: 2,
    },
    syncPrimaryButton: {
      height: 44,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    syncPrimaryButtonText: {
      color: palette.primaryButtonText,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },
    destructiveLabel: {
      color: palette.destructive,
    },
  });
}
