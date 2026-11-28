import {
  dateKey,
  getEffectivePeriodTarget,
  getHabitTarget,
  getMaxTargetCount,
  monthKeyFromDate,
  startOfWeek,
} from '@/utils/habit-progress';
import { getDatabase } from './database';

export type TargetPeriod = 'day' | 'week' | 'month';

export type Habit = {
  id: string;
  title: string;
  description: string;
  color: string;
  created_at: string;
  archived: number;
  target_per_week: number;
  target_count: number;
  target_period: TargetPeriod;
};

export type CheckIn = { id: string; habit_id: string; completed_at: string; date: string };
export type Note = { id: string; title: string; body: string; color: string; created_at: string; updated_at: string };

const mutationListeners = new Set<() => void>();

export function onDatabaseMutation(listener: () => void) {
  mutationListeners.add(listener);
  return () => {
    mutationListeners.delete(listener);
  };
}

function notifyDatabaseChanged() {
  for (const listener of mutationListeners) {
    try {
      listener();
    } catch {
      // Ignore listener errors so DB mutations always complete cleanly.
    }
  }
}

const id = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function normalizePeriod(period?: string): TargetPeriod {
  if (period === 'day' || period === 'week' || period === 'month') return period;
  return 'week';
}

export async function listHabits(includeArchived = false) {
  const db = await getDatabase();
  return db.getAllAsync<Habit>(`SELECT * FROM habits ${includeArchived ? '' : 'WHERE archived=0'} ORDER BY created_at DESC`);
}

export async function getHabit(habitId: string) {
  const db = await getDatabase();
  return db.getFirstAsync<Habit>('SELECT * FROM habits WHERE id=?', habitId);
}

export async function saveHabit(
  input: Pick<Habit, 'title' | 'description' | 'color'> & {
    target_per_week?: number;
    target_count?: number;
    target_period?: TargetPeriod;
  },
  habitId?: string,
) {
  const db = await getDatabase();
  const period = normalizePeriod(input.target_period);
  const rawCount = input.target_count ?? input.target_per_week ?? 3;
  const targetCount = Math.min(getMaxTargetCount(period), Math.max(1, Math.round(rawCount)));
  const legacyWeekly = Math.min(7, Math.max(1, targetCount));

  if (habitId) {
    await db.runAsync(
      'UPDATE habits SET title=?,description=?,color=?,target_per_week=?,target_count=?,target_period=? WHERE id=?',
      input.title.trim(),
      input.description.trim(),
      input.color,
      legacyWeekly,
      targetCount,
      period,
      habitId,
    );
  } else {
    await db.runAsync(
      'INSERT INTO habits(id,title,description,color,created_at,target_per_week,target_count,target_period) VALUES(?,?,?,?,?,?,?,?)',
      id(),
      input.title.trim(),
      input.description.trim(),
      input.color,
      new Date().toISOString(),
      legacyWeekly,
      targetCount,
      period,
    );
  }
  notifyDatabaseChanged();
}

export async function deleteHabit(habitId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM habits WHERE id=?', habitId);
  notifyDatabaseChanged();
}

export async function archiveHabit(habitId: string, archived: boolean) {
  const db = await getDatabase();
  await db.runAsync('UPDATE habits SET archived=? WHERE id=?', archived ? 1 : 0, habitId);
  notifyDatabaseChanged();
}

export async function listCheckIns(habitId?: string) {
  const db = await getDatabase();
  return habitId
    ? db.getAllAsync<CheckIn>('SELECT * FROM check_ins WHERE habit_id=? ORDER BY completed_at DESC', habitId)
    : db.getAllAsync<CheckIn>('SELECT * FROM check_ins ORDER BY completed_at DESC');
}

export async function listCheckInsBetween(startDate: string, endDate: string) {
  const db = await getDatabase();
  return db.getAllAsync<CheckIn>(
    'SELECT * FROM check_ins WHERE date >= ? AND date <= ? ORDER BY date ASC, completed_at ASC',
    startDate,
    endDate,
  );
}

export async function createCheckIn(habitId: string, date = todayKey(), completedAt = new Date().toISOString()) {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO check_ins(id,habit_id,completed_at,date) VALUES(?,?,?,?)', id(), habitId, completedAt, date);
  notifyDatabaseChanged();
}

export async function createCheckInIfAllowed(
  habit: Pick<Habit, 'id' | 'target_period' | 'target_count' | 'target_per_week'>,
  date = todayKey(),
  completedAt = new Date().toISOString(),
): Promise<boolean> {
  const db = await getDatabase();
  const { count: baseTarget, period } = getHabitTarget(habit);

  if (period === 'day') {
    await db.runAsync('INSERT INTO check_ins(id,habit_id,completed_at,date) VALUES(?,?,?,?)', id(), habit.id, completedAt, date);
    notifyDatabaseChanged();
    return true;
  }

  const existingToday = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM check_ins WHERE habit_id=? AND date=? LIMIT 1',
    habit.id,
    date,
  );
  if (existingToday) return false;

  const parsedDate = new Date(`${date}T12:00:00`);
  const refDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const effectiveTarget = getEffectivePeriodTarget(baseTarget, period, refDate);

  if (period === 'week') {
    const weekStartDate = startOfWeek(refDate);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekEndDate.getDate() + 6);
    const row = await db.getFirstAsync<{ days: number }>(
      'SELECT COUNT(DISTINCT date) AS days FROM check_ins WHERE habit_id=? AND date>=? AND date<=?',
      habit.id,
      dateKey(weekStartDate),
      dateKey(weekEndDate),
    );
    if ((row?.days ?? 0) >= effectiveTarget) return false;
  } else {
    const monthPrefix = `${monthKeyFromDate(refDate)}%`;
    const row = await db.getFirstAsync<{ days: number }>(
      'SELECT COUNT(DISTINCT date) AS days FROM check_ins WHERE habit_id=? AND date LIKE ?',
      habit.id,
      monthPrefix,
    );
    if ((row?.days ?? 0) >= effectiveTarget) return false;
  }

  await db.runAsync('INSERT INTO check_ins(id,habit_id,completed_at,date) VALUES(?,?,?,?)', id(), habit.id, completedAt, date);
  notifyDatabaseChanged();
  return true;
}

export async function updateCheckIn(checkInId: string, date: string, completedAt: string) {
  const db = await getDatabase();
  await db.runAsync('UPDATE check_ins SET date=?,completed_at=? WHERE id=?', date, completedAt, checkInId);
  notifyDatabaseChanged();
}

export async function deleteCheckIn(checkInId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM check_ins WHERE id=?', checkInId);
  notifyDatabaseChanged();
}

export async function deleteLatestCheckInForDate(habitId: string, date = todayKey()) {
  const db = await getDatabase();
  const latest = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM check_ins WHERE habit_id=? AND date=? ORDER BY completed_at DESC LIMIT 1',
    habitId,
    date,
  );
  if (latest) {
    await db.runAsync('DELETE FROM check_ins WHERE id=?', latest.id);
    notifyDatabaseChanged();
  }
}

export async function deleteCheckInsForDate(habitId: string, date = todayKey()) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM check_ins WHERE habit_id=? AND date=?', habitId, date);
  notifyDatabaseChanged();
}

export async function listNotes() {
  const db = await getDatabase();
  return db.getAllAsync<Note>('SELECT * FROM notes ORDER BY updated_at DESC');
}

export async function saveNote(input: { title?: string; body: string; color?: string }, noteId?: string) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const title = (input.title ?? '').trim();
  const body = input.body.trim();
  const color = (input.color ?? '').trim();
  if (noteId) {
    await db.runAsync('UPDATE notes SET title=?,body=?,color=?,updated_at=? WHERE id=?', title, body, color, now, noteId);
  } else {
    await db.runAsync(
      'INSERT INTO notes(id,title,body,color,created_at,updated_at) VALUES(?,?,?,?,?,?)',
      id(),
      title,
      body,
      color,
      now,
      now,
    );
  }
  notifyDatabaseChanged();
}

export async function deleteNote(noteId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM notes WHERE id=?', noteId);
  notifyDatabaseChanged();
}

export async function getSetting(key: string, fallback: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key=?', key);
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string) {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    key,
    value,
  );
  notifyDatabaseChanged();
}

export const ONBOARDING_COMPLETED_KEY = 'onboardingCompleted';

export type OnboardingHabitInput = {
  title: string;
  description?: string;
  color: string;
  target_count?: number;
  target_period?: TargetPeriod;
};

export async function isOnboardingCompleted(): Promise<boolean> {
  const db = await getDatabase();
  const flag = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key=?',
    ONBOARDING_COMPLETED_KEY,
  );
  if (flag?.value === 'true') return true;
  if (flag?.value === 'false') return false;

  const [habitRow, settingRow] = await Promise.all([
    db.getFirstAsync<{ id: string }>('SELECT id FROM habits LIMIT 1'),
    db.getFirstAsync<{ key: string }>(
      "SELECT key FROM app_settings WHERE key IN ('userName', 'mascot') LIMIT 1",
    ),
  ]);
  if (habitRow || settingRow) {
    await db.runAsync(
      'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      ONBOARDING_COMPLETED_KEY,
      'true',
    );
    return true;
  }
  return false;
}

export async function completeOnboarding(input: {
  userName: string;
  mascotId: string;
  habits?: OnboardingHabitInput[];
}) {
  const db = await getDatabase();
  const baseTime = Date.now();
  const habits = input.habits ?? [];
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      'userName',
      input.userName.trim(),
    );
    await db.runAsync(
      'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      'mascot',
      input.mascotId,
    );

    for (let i = 0; i < habits.length; i += 1) {
      const habit = habits[i];
      const title = habit.title.trim();
      if (!title) continue;
      const period = normalizePeriod(habit.target_period);
      const rawCount = habit.target_count ?? 1;
      const targetCount = Math.min(getMaxTargetCount(period), Math.max(1, Math.round(rawCount)));
      const legacyWeekly = Math.min(7, Math.max(1, targetCount));
      await db.runAsync(
        'INSERT INTO habits(id,title,description,color,created_at,target_per_week,target_count,target_period) VALUES(?,?,?,?,?,?,?,?)',
        id(),
        title,
        (habit.description ?? '').trim(),
        habit.color,
        new Date(baseTime + i).toISOString(),
        legacyWeekly,
        targetCount,
        period,
      );
    }

    await db.runAsync(
      'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      ONBOARDING_COMPLETED_KEY,
      'true',
    );
  });
  notifyDatabaseChanged();
}

export async function resetDatabase() {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM check_ins; DELETE FROM habits; DELETE FROM notes; DELETE FROM app_settings;');
  });
  notifyDatabaseChanged();
}
