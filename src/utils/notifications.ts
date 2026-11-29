import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME, getMascot } from '@/constants/mascots';
import {
  DEFAULT_REMINDER_TIME,
  getSetting,
  listHabits,
  normalizeReminderIntervalHours,
  normalizeReminderTime,
  parseReminderWeekdays,
  type Habit,
  type ReminderWeekday,
} from '@/db/habits';
import { getHabitTarget } from '@/utils/habit-progress';
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

export const REMINDERS_SETTING_KEY = 'reminders';
export const DEFAULT_REMINDERS_SETTING = 'Off';
export const REMINDER_TIME_SETTING_KEY = 'reminderTime';
export const REMINDERS_CHANNEL_ID = 'habit-reminders';
export const MAX_IOS_SCHEDULED_NOTIFICATIONS = 64;

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export type WeekStartDay = 'Monday' | 'Sunday';
export type DailyReminderSlot = { hour: number; minute: number; hhmm: string };

export const WEEKDAY_META: Record<ReminderWeekday, { short: string; letter: string; full: string }> = {
  1: { short: 'Sun', letter: 'S', full: 'Sunday' },
  2: { short: 'Mon', letter: 'M', full: 'Monday' },
  3: { short: 'Tue', letter: 'T', full: 'Tuesday' },
  4: { short: 'Wed', letter: 'W', full: 'Wednesday' },
  5: { short: 'Thu', letter: 'T', full: 'Thursday' },
  6: { short: 'Fri', letter: 'F', full: 'Friday' },
  7: { short: 'Sat', letter: 'S', full: 'Saturday' },
};

const MONDAY_FIRST_WEEKDAYS: ReminderWeekday[] = [2, 3, 4, 5, 6, 7, 1];
const SUNDAY_FIRST_WEEKDAYS: ReminderWeekday[] = [1, 2, 3, 4, 5, 6, 7];

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

let configured = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightSync: Promise<{ synced: boolean; scheduledCount: number }> | null = null;
let syncPending = false;

export function isNotificationsSupported(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

export function getOrderedWeekdays(weekStart: WeekStartDay = 'Monday'): ReminderWeekday[] {
  return weekStart === 'Sunday' ? SUNDAY_FIRST_WEEKDAYS : MONDAY_FIRST_WEEKDAYS;
}

export function parseReminderTime(hhmm?: string | null): { hour: number; minute: number } {
  const normalized = normalizeReminderTime(hhmm);
  const [hourStr, minuteStr] = normalized.split(':');
  return {
    hour: Number(hourStr),
    minute: Number(minuteStr),
  };
}

export function formatReminderTime(hhmm?: string | null): string {
  const { hour, minute } = parseReminderTime(hhmm);
  const sample = new Date(2026, 0, 1, hour, minute, 0, 0);
  return timeFormatter.format(sample);
}

export function getDailyReminderSlots(
  startTimeHHMM: string | null | undefined,
  targetCount: number,
  intervalHours: number,
): DailyReminderSlot[] {
  const { hour: startHour, minute: startMinute } = parseReminderTime(startTimeHHMM);
  const startHHMM = `${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`;
  const safeCount = Math.max(1, Math.round(targetCount));
  const safeInterval = normalizeReminderIntervalHours(intervalHours);

  if (safeCount <= 1 || safeInterval <= 0) {
    return [{ hour: startHour, minute: startMinute, hhmm: startHHMM }];
  }

  const slots: DailyReminderSlot[] = [];
  const startTotalMinutes = startHour * 60 + startMinute;
  const stepMinutes = safeInterval * 60;

  for (let i = 0; i < safeCount; i += 1) {
    const totalMinutes = startTotalMinutes + i * stepMinutes;
    if (totalMinutes >= 24 * 60) break;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    slots.push({
      hour,
      minute,
      hhmm: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    });
  }

  return slots.length > 0 ? slots : [{ hour: startHour, minute: startMinute, hhmm: startHHMM }];
}

export function formatReminderWeekdays(
  weekdays: readonly ReminderWeekday[],
  weekStart: WeekStartDay = 'Monday',
): string {
  const normalized = parseReminderWeekdays(weekdays);
  if (normalized.length === 0) return 'No days';
  if (normalized.length === 7) return 'Every day';

  const key = normalized.join(',');
  if (key === '2,3,4,5,6') return 'Weekdays';
  if (key === '1,7') return 'Weekends';

  const order = getOrderedWeekdays(weekStart);
  const selectedSet = new Set(normalized);
  return order
    .filter((day) => selectedSet.has(day))
    .map((day) => WEEKDAY_META[day].short)
    .join(', ');
}

export function formatHabitReminderSummary(
  habit: Pick<
    Habit,
    | 'target_period'
    | 'target_count'
    | 'target_per_week'
    | 'reminder_time'
    | 'reminder_interval_hours'
    | 'reminder_weekdays'
  >,
  weekStart: WeekStartDay = 'Monday',
): string {
  const { count, period } = getHabitTarget(habit);
  const formattedTime = formatReminderTime(habit.reminder_time);

  if (period === 'day' && count > 1) {
    const interval = normalizeReminderIntervalHours(habit.reminder_interval_hours);
    if (interval > 0) {
      return `${formattedTime} · every ${interval}h`;
    }
    return formattedTime;
  }

  if (period === 'week') {
    const weekdays = parseReminderWeekdays(habit.reminder_weekdays);
    if (weekdays.length === 0 || weekdays.length === 7) {
      return `Daily · ${formattedTime}`;
    }
    return `${formatReminderWeekdays(weekdays, weekStart)} · ${formattedTime}`;
  }

  return formattedTime;
}

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
      name: 'Habit Reminders',
      description: 'Daily and per-habit check-in reminders',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#78E06F',

    });
  } catch {
    // Ignore channel setup errors on unsupported environments.
  }
}

export function configureNotifications(): void {
  if (configured || !isNotificationsSupported()) return;
  configured = true;
  try {
    setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    void ensureAndroidNotificationChannel();
  } catch {
    configured = false;
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (!isNotificationsSupported()) return 'unsupported';
  try {
    const perms = await getPermissionsAsync();
    if (perms.granted || perms.status === 'granted') return 'granted';
    if (perms.status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
  status: NotificationPermissionState;
}> {
  if (!isNotificationsSupported()) {
    return { granted: false, canAskAgain: false, status: 'unsupported' };
  }

  try {
    configureNotifications();
    await ensureAndroidNotificationChannel();

    const existing = await getPermissionsAsync();
    if (existing.granted || existing.status === 'granted') {
      return { granted: true, canAskAgain: true, status: 'granted' };
    }

    if (!existing.canAskAgain) {
      return { granted: false, canAskAgain: false, status: 'denied' };
    }

    const requested = await requestPermissionsAsync();
    const granted = Boolean(requested.granted || requested.status === 'granted');
    return {
      granted,
      canAskAgain: requested.canAskAgain ?? !granted,
      status: granted ? 'granted' : 'denied',
    };
  } catch {
    return { granted: false, canAskAgain: false, status: 'unsupported' };
  }
}

export async function cancelAllHabitReminders(): Promise<void> {
  if (!isNotificationsSupported()) return;
  try {
    await cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore cancellation failures on unsupported environments.
  }
}

async function performNotificationSync(): Promise<{ synced: boolean; scheduledCount: number }> {
  if (!isNotificationsSupported()) {
    return { synced: false, scheduledCount: 0 };
  }

  try {
    const permissionStatus = await getNotificationPermissionStatus();
    if (permissionStatus !== 'granted') {
      await cancelAllHabitReminders();
      return { synced: false, scheduledCount: 0 };
    }

    configureNotifications();
    await ensureAndroidNotificationChannel();

    const [remindersSetting, reminderTimeSetting, storedName, storedMascot, activeHabits] =
      await Promise.all([
        getSetting(REMINDERS_SETTING_KEY, DEFAULT_REMINDERS_SETTING),
        getSetting(REMINDER_TIME_SETTING_KEY, DEFAULT_REMINDER_TIME),
        getSetting('userName', DEFAULT_USER_NAME),
        getSetting('mascot', DEFAULT_MASCOT_ID),
        listHabits(false),
      ]);

    await cancelAllScheduledNotificationsAsync();

    const cleanName = storedName.trim() || DEFAULT_USER_NAME;
    const mascot = getMascot(storedMascot || DEFAULT_MASCOT_ID);
    const maxScheduled =
      Platform.OS === 'ios' ? MAX_IOS_SCHEDULED_NOTIFICATIONS : Number.POSITIVE_INFINITY;
    let scheduledCount = 0;

    if (remindersSetting === 'On' && scheduledCount < maxScheduled) {
      const { hour, minute } = parseReminderTime(reminderTimeSetting);
      const body =
        activeHabits.length > 0
          ? `${mascot.label} is cheering you on — check in on your habits to keep your streak alive.`
          : `${mascot.label} says hi! Take a moment to review your goals for today.`;

      await scheduleNotificationAsync({
        content: {
          title: `Time to check in, ${cleanName}!`,
          body,
          sound: true,
          data: {
            url: '/(tabs)',
            kind: 'daily',
          },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: REMINDERS_CHANNEL_ID,
        },
      });
      scheduledCount += 1;
    }

    for (const habit of activeHabits) {
      if (!habit.reminder_enabled) continue;
      if (scheduledCount >= maxScheduled) break;

      const { count, period } = getHabitTarget(habit);
      const { hour, minute } = parseReminderTime(habit.reminder_time);
      const customBody = habit.description.trim();
      const body =
        customBody ||
        `${mascot.label} reminder: tap to log your progress for ${habit.title}.`;

      if (period === 'day' && count > 1) {
        const intervalHours = normalizeReminderIntervalHours(habit.reminder_interval_hours);
        const slots = getDailyReminderSlots(habit.reminder_time, count, intervalHours);
        for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
          if (scheduledCount >= maxScheduled) break;
          const slot = slots[slotIndex];
          await scheduleNotificationAsync({
            content: {
              title: habit.title,
              body,
              sound: true,
              data: {
                url: `/habit/${habit.id}`,
                habitId: habit.id,
                kind: 'habit',
                slotIndex,
              },
            },
            trigger: {
              type: SchedulableTriggerInputTypes.DAILY,
              hour: slot.hour,
              minute: slot.minute,
              channelId: REMINDERS_CHANNEL_ID,
            },
          });
          scheduledCount += 1;
        }
        continue;
      }

      if (period === 'week') {
        const weekdays = parseReminderWeekdays(habit.reminder_weekdays);
        if (weekdays.length > 0 && weekdays.length < 7) {
          for (const weekday of weekdays) {
            if (scheduledCount >= maxScheduled) break;
            await scheduleNotificationAsync({
              content: {
                title: habit.title,
                body,
                sound: true,
                data: {
                  url: `/habit/${habit.id}`,
                  habitId: habit.id,
                  kind: 'habit',
                  weekday,
                },
              },
              trigger: {
                type: SchedulableTriggerInputTypes.WEEKLY,
                weekday,
                hour,
                minute,
                channelId: REMINDERS_CHANNEL_ID,
              },
            });
            scheduledCount += 1;
          }
          continue;
        }
      }

      await scheduleNotificationAsync({
        content: {
          title: habit.title,
          body,
          sound: true,
          data: {
            url: `/habit/${habit.id}`,
            habitId: habit.id,
            kind: 'habit',
          },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: REMINDERS_CHANNEL_ID,
        },
      });
      scheduledCount += 1;
    }

    return { synced: true, scheduledCount };
  } catch {
    return { synced: false, scheduledCount: 0 };
  }
}

export async function syncScheduledNotifications(): Promise<{
  synced: boolean;
  scheduledCount: number;
}> {
  if (!isNotificationsSupported()) {
    return { synced: false, scheduledCount: 0 };
  }

  if (inFlightSync) {
    syncPending = true;
    return inFlightSync;
  }

  inFlightSync = (async () => {
    let result = await performNotificationSync();
    while (syncPending) {
      syncPending = false;
      result = await performNotificationSync();
    }
    return result;
  })().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}

export function scheduleNotificationSync(delayMs = 250): void {
  if (!isNotificationsSupported()) return;
  if (syncTimer) {
    clearTimeout(syncTimer);
  }
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void syncScheduledNotifications();
  }, delayMs);
}

export async function sendTestNotification(): Promise<{
  sent: boolean;
  canAskAgain: boolean;
}> {
  if (!isNotificationsSupported()) {
    return { sent: false, canAskAgain: false };
  }

  const perm = await requestNotificationPermission();
  if (!perm.granted) {
    return { sent: false, canAskAgain: perm.canAskAgain };
  }

  try {
    const [storedName, storedMascot] = await Promise.all([
      getSetting('userName', DEFAULT_USER_NAME),
      getSetting('mascot', DEFAULT_MASCOT_ID),
    ]);
    const cleanName = storedName.trim() || DEFAULT_USER_NAME;
    const mascot = getMascot(storedMascot || DEFAULT_MASCOT_ID);

    await scheduleNotificationAsync({
      content: {
        title: `Reminders are ready, ${cleanName}!`,
        body: `${mascot.label} will nudge you right on schedule to keep your habits rolling.`,
        sound: true,
        data: {
          url: '/(tabs)',
          kind: 'test',
        },
      },
      trigger: null,
    });
    return { sent: true, canAskAgain: true };
  } catch {
    return { sent: false, canAskAgain: true };
  }
}
