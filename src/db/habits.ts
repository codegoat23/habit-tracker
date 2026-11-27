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
  const targetCount = Math.min(99, Math.max(1, Math.round(rawCount)));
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
}

export async function deleteHabit(habitId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM habits WHERE id=?', habitId);
}

export async function archiveHabit(habitId: string, archived: boolean) {
  const db = await getDatabase();
  await db.runAsync('UPDATE habits SET archived=? WHERE id=?', archived ? 1 : 0, habitId);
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
}

export async function updateCheckIn(checkInId: string, date: string, completedAt: string) {
  const db = await getDatabase();
  await db.runAsync('UPDATE check_ins SET date=?,completed_at=? WHERE id=?', date, completedAt, checkInId);
}

export async function deleteCheckIn(checkInId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM check_ins WHERE id=?', checkInId);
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
  }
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
}

export async function deleteNote(noteId: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM notes WHERE id=?', noteId);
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
}

export async function resetDatabase() {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM check_ins; DELETE FROM habits; DELETE FROM notes; DELETE FROM app_settings;');
  });
}
