import * as Network from 'expo-network';
import { getDatabase } from '@/db/database';
import {
  getPendingSyncCount,
  isSyncedSettingKey,
  normalizeReminderIntervalHours,
  normalizeReminderTime,
  notifyDatabaseChanged,
  serializeReminderWeekdays,
  SYNCED_SETTING_KEYS,
  type TargetPeriod,
} from '@/db/habits';
import { supabase } from '@/lib/supabase';
import { getMaxTargetCount } from '@/utils/habit-progress';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type SyncMeta = {
  lastUserId: string | null;
  lastSyncedAt: string | null;
};

export type LocalDataSummary = {
  habits: number;
  checkIns: number;
  notes: number;
  syncedSettings: number;
  hasAnyData: boolean;
};

export type SyncRunResult = {
  status: 'synced' | 'offline' | 'error';
  pulledCount: number;
  pushedCount: number;
  pendingCount: number;
  lastSyncedAt: string | null;
  mascotChanged: boolean;
  error?: string;
};

const SYNC_KEY_LAST_USER_ID = 'last_user_id';
const SYNC_KEY_LAST_SYNCED_AT = 'last_synced_at';
const SYNC_KEY_CURSOR_HABITS = 'cursor_habits';
const SYNC_KEY_CURSOR_CHECK_INS = 'cursor_check_ins';
const SYNC_KEY_CURSOR_NOTES = 'cursor_notes';
const SYNC_KEY_CURSOR_PREFS = 'cursor_preferences';

const PULL_PAGE_SIZE = 500;
const PUSH_BATCH_SIZE = 200;

type LocalHabitRow = {
  id: string;
  title: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
  archived: number;
  target_per_week: number;
  target_count: number;
  target_period: TargetPeriod;
  reminder_enabled: number;
  reminder_time: string;
  reminder_interval_hours: number;
  reminder_weekdays: string;
};

type RemoteHabitRow = {
  user_id: string;
  id: string;
  title: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  server_updated_at: string;
  archived: boolean;
  target_per_week: number;
  target_count: number;
  target_period: string;
  reminder_enabled: boolean;
  reminder_time: string;
  reminder_interval_hours: number;
  reminder_weekdays: string;
};

type LocalCheckInRow = {
  id: string;
  habit_id: string;
  completed_at: string;
  date: string;
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
};

type RemoteCheckInRow = {
  user_id: string;
  id: string;
  habit_id: string;
  completed_at: string;
  date: string;
  updated_at: string;
  deleted_at: string | null;
  server_updated_at: string;
};

type LocalNoteRow = {
  id: string;
  title: string;
  body: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
};

type RemoteNoteRow = {
  user_id: string;
  id: string;
  title: string;
  body: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  server_updated_at: string;
};

type LocalSettingRow = {
  key: string;
  value: string;
  updated_at: string;
  dirty: number;
};

type RemotePreferenceRow = {
  user_id: string;
  key: string;
  value: string;
  updated_at: string;
  server_updated_at: string;
};

function normalizeIso(value: string | null | undefined, fallback?: string): string {
  if (!value) return fallback ?? new Date().toISOString();
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return fallback ?? value;
  return new Date(parsed).toISOString();
}

function normalizeNullableIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  return new Date(parsed).toISOString();
}

function compareIsoTimestamps(a: string | null | undefined, b: string | null | undefined): number {
  const aMs = a ? Date.parse(a) : Number.NaN;
  const bMs = b ? Date.parse(b) : Number.NaN;
  if (!Number.isNaN(aMs) && !Number.isNaN(bMs)) {
    if (aMs === bMs) return 0;
    return aMs > bMs ? 1 : -1;
  }
  const aStr = a ?? '';
  const bStr = b ?? '';
  if (aStr === bStr) return 0;
  return aStr > bStr ? 1 : -1;
}

function normalizeTargetPeriod(period: string | null | undefined): TargetPeriod {
  if (period === 'day' || period === 'week' || period === 'month') return period;
  return 'week';
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function getSyncStateValue(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key=?', key);
  return row?.value ?? null;
}

async function setSyncStateValue(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    key,
    value,
  );
}

export async function getSyncMeta(): Promise<SyncMeta> {
  const [lastUserId, lastSyncedAt] = await Promise.all([
    getSyncStateValue(SYNC_KEY_LAST_USER_ID),
    getSyncStateValue(SYNC_KEY_LAST_SYNCED_AT),
  ]);
  return { lastUserId, lastSyncedAt };
}

export async function getLocalDataSummary(): Promise<LocalDataSummary> {
  const db = await getDatabase();
  const [habitsRow, checkInsRow, notesRow, settingsRow] = await Promise.all([
    db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM habits WHERE deleted_at IS NULL'),
    db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM check_ins WHERE deleted_at IS NULL'),
    db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM notes WHERE deleted_at IS NULL'),
    db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM app_settings WHERE key IN ('userName', 'mascot', 'weekStart', 'appearance')",
    ),
  ]);

  const habits = habitsRow?.count ?? 0;
  const checkIns = checkInsRow?.count ?? 0;
  const notes = notesRow?.count ?? 0;
  const syncedSettings = settingsRow?.count ?? 0;

  return {
    habits,
    checkIns,
    notes,
    syncedSettings,
    hasAnyData: habits > 0 || checkIns > 0 || notes > 0 || syncedSettings > 0,
  };
}

export async function markAllLocalDataDirtyAndResetCursors(): Promise<void> {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE habits SET dirty = 1, updated_at = COALESCE(NULLIF(updated_at, ''), created_at)");
    await db.runAsync("UPDATE check_ins SET dirty = 1, updated_at = COALESCE(NULLIF(updated_at, ''), completed_at)");
    await db.runAsync("UPDATE notes SET dirty = 1, updated_at = COALESCE(NULLIF(updated_at, ''), created_at)");
    await db.runAsync(
      `UPDATE app_settings
       SET dirty = 1, updated_at = CASE WHEN updated_at = '' THEN ? ELSE updated_at END
       WHERE key IN ('userName', 'mascot', 'weekStart', 'appearance')`,
      nowIso,
    );
    await db.runAsync(
      'DELETE FROM sync_state WHERE key IN (?,?,?,?)',
      SYNC_KEY_CURSOR_HABITS,
      SYNC_KEY_CURSOR_CHECK_INS,
      SYNC_KEY_CURSOR_NOTES,
      SYNC_KEY_CURSOR_PREFS,
    );
  });
}

export async function clearLocalUserData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      'DELETE FROM check_ins; DELETE FROM habits; DELETE FROM notes; DELETE FROM app_settings; DELETE FROM sync_state;',
    );
  });
  notifyDatabaseChanged('reset');
}

export async function checkOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    if (state.isConnected === false) return false;
    if (state.isInternetReachable === false) return false;
    return true;
  } catch {
    return true;
  }
}

async function fetchPaginatedTable<TRow extends { server_updated_at: string }>(
  table: 'habits' | 'check_ins' | 'notes' | 'user_preferences',
  userId: string,
  cursor: string | null,
): Promise<{ rows: TRow[]; nextCursor: string | null }> {
  if (!supabase) return { rows: [], nextCursor: cursor };

  const allRows: TRow[] = [];
  let offset = 0;
  let maxServerUpdatedAt = cursor;

  while (true) {
    let query = supabase
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .order('server_updated_at', { ascending: true })
      .range(offset, offset + PULL_PAGE_SIZE - 1);

    if (cursor) {
      query = query.gte('server_updated_at', cursor);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Pull ${table} failed: ${error.message}`);
    }

    const page = (data ?? []) as TRow[];
    allRows.push(...page);

    for (const row of page) {
      if (!maxServerUpdatedAt || compareIsoTimestamps(row.server_updated_at, maxServerUpdatedAt) > 0) {
        maxServerUpdatedAt = row.server_updated_at;
      }
    }

    if (page.length < PULL_PAGE_SIZE) break;
    offset += PULL_PAGE_SIZE;
  }

  return { rows: allRows, nextCursor: maxServerUpdatedAt };
}

async function runSyncOnce(userId: string): Promise<SyncRunResult> {
  if (!supabase) {
    const pendingCount = await getPendingSyncCount();
    const meta = await getSyncMeta();
    return {
      status: 'error',
      pulledCount: 0,
      pushedCount: 0,
      pendingCount,
      lastSyncedAt: meta.lastSyncedAt,
      mascotChanged: false,
      error: 'Supabase is not configured.',
    };
  }

  const online = await checkOnline();
  if (!online) {
    const [pendingCount, meta] = await Promise.all([getPendingSyncCount(), getSyncMeta()]);
    return {
      status: 'offline',
      pulledCount: 0,
      pushedCount: 0,
      pendingCount,
      lastSyncedAt: meta.lastSyncedAt,
      mascotChanged: false,
    };
  }

  const db = await getDatabase();
  const [cursorHabits, cursorCheckIns, cursorNotes, cursorPrefs] = await Promise.all([
    getSyncStateValue(SYNC_KEY_CURSOR_HABITS),
    getSyncStateValue(SYNC_KEY_CURSOR_CHECK_INS),
    getSyncStateValue(SYNC_KEY_CURSOR_NOTES),
    getSyncStateValue(SYNC_KEY_CURSOR_PREFS),
  ]);

  // 1. PULL PHASE (FK order: habits -> check_ins -> notes -> user_preferences)
  const pulledHabits = await fetchPaginatedTable<RemoteHabitRow>('habits', userId, cursorHabits);
  const pulledCheckIns = await fetchPaginatedTable<RemoteCheckInRow>('check_ins', userId, cursorCheckIns);
  const pulledNotes = await fetchPaginatedTable<RemoteNoteRow>('notes', userId, cursorNotes);
  const pulledPrefs = await fetchPaginatedTable<RemotePreferenceRow>('user_preferences', userId, cursorPrefs);

  let appliedChanges = 0;
  let mascotChanged = false;

  await db.withTransactionAsync(async () => {
    for (const remote of pulledHabits.rows) {
      const remoteUpdatedAt = normalizeIso(remote.updated_at, normalizeIso(remote.created_at));
      const remoteCreatedAt = normalizeIso(remote.created_at, remoteUpdatedAt);
      const remoteDeletedAt = normalizeNullableIso(remote.deleted_at);
      const period = normalizeTargetPeriod(remote.target_period);
      const targetCount = Math.min(getMaxTargetCount(period), Math.max(1, Math.round(remote.target_count ?? 3)));
      const legacyWeekly = Math.min(7, Math.max(1, Math.round(remote.target_per_week ?? targetCount)));
      const archived = remote.archived ? 1 : 0;
      const reminderEnabled = remote.reminder_enabled ? 1 : 0;
      const reminderTime = normalizeReminderTime(remote.reminder_time);
      const reminderIntervalHours = normalizeReminderIntervalHours(remote.reminder_interval_hours);
      const reminderWeekdays = serializeReminderWeekdays(remote.reminder_weekdays);

      const local = await db.getFirstAsync<LocalHabitRow>('SELECT * FROM habits WHERE id=?', remote.id);
      const shouldApply =
        !local ||
        local.dirty === 0 ||
        compareIsoTimestamps(remoteUpdatedAt, local.updated_at) >= 0;

      if (!shouldApply) continue;

      const changed =
        !local ||
        local.title !== remote.title ||
        local.description !== (remote.description ?? '') ||
        local.color !== remote.color ||
        local.archived !== archived ||
        local.target_per_week !== legacyWeekly ||
        local.target_count !== targetCount ||
        local.target_period !== period ||
        local.reminder_enabled !== reminderEnabled ||
        local.reminder_time !== reminderTime ||
        local.reminder_interval_hours !== reminderIntervalHours ||
        local.reminder_weekdays !== reminderWeekdays ||
        (local.deleted_at ?? null) !== remoteDeletedAt ||
        compareIsoTimestamps(local.updated_at, remoteUpdatedAt) !== 0;

      if (local) {
        await db.runAsync(
          `UPDATE habits
           SET title=?,description=?,color=?,created_at=?,updated_at=?,deleted_at=?,dirty=0,
               archived=?,target_per_week=?,target_count=?,target_period=?,
               reminder_enabled=?,reminder_time=?,reminder_interval_hours=?,reminder_weekdays=?
           WHERE id=?`,
          remote.title,
          remote.description ?? '',
          remote.color,
          remoteCreatedAt,
          remoteUpdatedAt,
          remoteDeletedAt,
          archived,
          legacyWeekly,
          targetCount,
          period,
          reminderEnabled,
          reminderTime,
          reminderIntervalHours,
          reminderWeekdays,
          remote.id,
        );
      } else {
        await db.runAsync(
          `INSERT INTO habits(
             id,title,description,color,created_at,updated_at,deleted_at,dirty,
             archived,target_per_week,target_count,target_period,
             reminder_enabled,reminder_time,reminder_interval_hours,reminder_weekdays
           ) VALUES(?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?)`,
          remote.id,
          remote.title,
          remote.description ?? '',
          remote.color,
          remoteCreatedAt,
          remoteUpdatedAt,
          remoteDeletedAt,
          archived,
          legacyWeekly,
          targetCount,
          period,
          reminderEnabled,
          reminderTime,
          reminderIntervalHours,
          reminderWeekdays,
        );
      }

      if (changed) appliedChanges += 1;
    }

    for (const remote of pulledCheckIns.rows) {
      const parentHabit = await db.getFirstAsync<{ id: string }>('SELECT id FROM habits WHERE id=?', remote.habit_id);
      if (!parentHabit) continue;

      const remoteCompletedAt = normalizeIso(remote.completed_at);
      const remoteUpdatedAt = normalizeIso(remote.updated_at, remoteCompletedAt);
      const remoteDeletedAt = normalizeNullableIso(remote.deleted_at);

      const local = await db.getFirstAsync<LocalCheckInRow>('SELECT * FROM check_ins WHERE id=?', remote.id);
      const shouldApply =
        !local ||
        local.dirty === 0 ||
        compareIsoTimestamps(remoteUpdatedAt, local.updated_at) >= 0;

      if (!shouldApply) continue;

      const changed =
        !local ||
        local.habit_id !== remote.habit_id ||
        local.date !== remote.date ||
        compareIsoTimestamps(local.completed_at, remoteCompletedAt) !== 0 ||
        (local.deleted_at ?? null) !== remoteDeletedAt ||
        compareIsoTimestamps(local.updated_at, remoteUpdatedAt) !== 0;

      if (local) {
        await db.runAsync(
          `UPDATE check_ins
           SET habit_id=?,completed_at=?,date=?,updated_at=?,deleted_at=?,dirty=0
           WHERE id=?`,
          remote.habit_id,
          remoteCompletedAt,
          remote.date,
          remoteUpdatedAt,
          remoteDeletedAt,
          remote.id,
        );
      } else {
        await db.runAsync(
          `INSERT INTO check_ins(id,habit_id,completed_at,date,updated_at,deleted_at,dirty)
           VALUES(?,?,?,?,?,?,0)`,
          remote.id,
          remote.habit_id,
          remoteCompletedAt,
          remote.date,
          remoteUpdatedAt,
          remoteDeletedAt,
        );
      }

      if (changed) appliedChanges += 1;
    }

    for (const remote of pulledNotes.rows) {
      const remoteUpdatedAt = normalizeIso(remote.updated_at, normalizeIso(remote.created_at));
      const remoteCreatedAt = normalizeIso(remote.created_at, remoteUpdatedAt);
      const remoteDeletedAt = normalizeNullableIso(remote.deleted_at);

      const local = await db.getFirstAsync<LocalNoteRow>('SELECT * FROM notes WHERE id=?', remote.id);
      const shouldApply =
        !local ||
        local.dirty === 0 ||
        compareIsoTimestamps(remoteUpdatedAt, local.updated_at) >= 0;

      if (!shouldApply) continue;

      const changed =
        !local ||
        local.title !== (remote.title ?? '') ||
        local.body !== remote.body ||
        local.color !== (remote.color ?? '') ||
        (local.deleted_at ?? null) !== remoteDeletedAt ||
        compareIsoTimestamps(local.updated_at, remoteUpdatedAt) !== 0;

      if (local) {
        await db.runAsync(
          `UPDATE notes
           SET title=?,body=?,color=?,created_at=?,updated_at=?,deleted_at=?,dirty=0
           WHERE id=?`,
          remote.title ?? '',
          remote.body,
          remote.color ?? '',
          remoteCreatedAt,
          remoteUpdatedAt,
          remoteDeletedAt,
          remote.id,
        );
      } else {
        await db.runAsync(
          `INSERT INTO notes(id,title,body,color,created_at,updated_at,deleted_at,dirty)
           VALUES(?,?,?,?,?,?,?,0)`,
          remote.id,
          remote.title ?? '',
          remote.body,
          remote.color ?? '',
          remoteCreatedAt,
          remoteUpdatedAt,
          remoteDeletedAt,
        );
      }

      if (changed) appliedChanges += 1;
    }

    for (const remote of pulledPrefs.rows) {
      if (!isSyncedSettingKey(remote.key)) continue;

      const remoteUpdatedAt = normalizeIso(remote.updated_at);
      const local = await db.getFirstAsync<LocalSettingRow>(
        'SELECT key, value, updated_at, dirty FROM app_settings WHERE key=?',
        remote.key,
      );
      const shouldApply =
        !local ||
        local.dirty === 0 ||
        compareIsoTimestamps(remoteUpdatedAt, local.updated_at) >= 0;

      if (!shouldApply) continue;

      const changed = !local || local.value !== remote.value;
      await db.runAsync(
        `INSERT INTO app_settings(key,value,updated_at,dirty) VALUES(?,?,?,0)
         ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, dirty=0`,
        remote.key,
        remote.value,
        remoteUpdatedAt,
      );

      if (changed) {
        appliedChanges += 1;
        if (remote.key === 'mascot') {
          mascotChanged = true;
        }
      }
    }
  });

  // 2. PUSH PHASE (FK order: habits -> check_ins -> notes -> user_preferences)
  let pushedCount = 0;

  const dirtyHabits = await db.getAllAsync<LocalHabitRow>('SELECT * FROM habits WHERE dirty = 1');
  for (const batch of chunkArray(dirtyHabits, PUSH_BATCH_SIZE)) {
    const payload = batch.map((row) => ({
      user_id: userId,
      id: row.id,
      title: row.title,
      description: row.description,
      color: row.color,
      created_at: normalizeIso(row.created_at),
      updated_at: normalizeIso(row.updated_at, row.created_at),
      deleted_at: normalizeNullableIso(row.deleted_at),
      archived: Boolean(row.archived),
      target_per_week: row.target_per_week,
      target_count: row.target_count,
      target_period: row.target_period,
      reminder_enabled: Boolean(row.reminder_enabled),
      reminder_time: row.reminder_time,
      reminder_interval_hours: row.reminder_interval_hours,
      reminder_weekdays: row.reminder_weekdays,
    }));

    const { error } = await supabase.from('habits').upsert(payload, { onConflict: 'user_id,id' });
    if (error) {
      throw new Error(`Push habits failed: ${error.message}`);
    }

    await db.withTransactionAsync(async () => {
      for (const row of batch) {
        await db.runAsync('UPDATE habits SET dirty = 0 WHERE id = ? AND updated_at = ?', row.id, row.updated_at);
      }
    });
    pushedCount += batch.length;
  }

  const dirtyCheckIns = await db.getAllAsync<LocalCheckInRow>('SELECT * FROM check_ins WHERE dirty = 1');
  for (const batch of chunkArray(dirtyCheckIns, PUSH_BATCH_SIZE)) {
    const payload = batch.map((row) => ({
      user_id: userId,
      id: row.id,
      habit_id: row.habit_id,
      completed_at: normalizeIso(row.completed_at),
      date: row.date,
      updated_at: normalizeIso(row.updated_at, row.completed_at),
      deleted_at: normalizeNullableIso(row.deleted_at),
    }));

    const { error } = await supabase.from('check_ins').upsert(payload, { onConflict: 'user_id,id' });
    if (error) {
      throw new Error(`Push check_ins failed: ${error.message}`);
    }

    await db.withTransactionAsync(async () => {
      for (const row of batch) {
        await db.runAsync('UPDATE check_ins SET dirty = 0 WHERE id = ? AND updated_at = ?', row.id, row.updated_at);
      }
    });
    pushedCount += batch.length;
  }

  const dirtyNotes = await db.getAllAsync<LocalNoteRow>('SELECT * FROM notes WHERE dirty = 1');
  for (const batch of chunkArray(dirtyNotes, PUSH_BATCH_SIZE)) {
    const payload = batch.map((row) => ({
      user_id: userId,
      id: row.id,
      title: row.title,
      body: row.body,
      color: row.color,
      created_at: normalizeIso(row.created_at),
      updated_at: normalizeIso(row.updated_at, row.created_at),
      deleted_at: normalizeNullableIso(row.deleted_at),
    }));

    const { error } = await supabase.from('notes').upsert(payload, { onConflict: 'user_id,id' });
    if (error) {
      throw new Error(`Push notes failed: ${error.message}`);
    }

    await db.withTransactionAsync(async () => {
      for (const row of batch) {
        await db.runAsync('UPDATE notes SET dirty = 0 WHERE id = ? AND updated_at = ?', row.id, row.updated_at);
      }
    });
    pushedCount += batch.length;
  }

  const placeholders = SYNCED_SETTING_KEYS.map(() => '?').join(',');
  const dirtyPrefs = await db.getAllAsync<LocalSettingRow>(
    `SELECT key, value, updated_at, dirty FROM app_settings WHERE dirty = 1 AND key IN (${placeholders})`,
    ...SYNCED_SETTING_KEYS,
  );
  for (const batch of chunkArray(dirtyPrefs, PUSH_BATCH_SIZE)) {
    const payload = batch.map((row) => ({
      user_id: userId,
      key: row.key,
      value: row.value,
      updated_at: normalizeIso(row.updated_at),
    }));

    const { error } = await supabase
      .from('user_preferences')
      .upsert(payload, { onConflict: 'user_id,key' });
    if (error) {
      throw new Error(`Push user_preferences failed: ${error.message}`);
    }

    await db.withTransactionAsync(async () => {
      for (const row of batch) {
        await db.runAsync(
          'UPDATE app_settings SET dirty = 0 WHERE key = ? AND updated_at = ?',
          row.key,
          row.updated_at,
        );
      }
    });
    pushedCount += batch.length;
  }

  // 3. ADVANCE CURSORS & METADATA
  const nowIso = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    if (pulledHabits.nextCursor) {
      await db.runAsync(
        'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        SYNC_KEY_CURSOR_HABITS,
        pulledHabits.nextCursor,
      );
    }
    if (pulledCheckIns.nextCursor) {
      await db.runAsync(
        'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        SYNC_KEY_CURSOR_CHECK_INS,
        pulledCheckIns.nextCursor,
      );
    }
    if (pulledNotes.nextCursor) {
      await db.runAsync(
        'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        SYNC_KEY_CURSOR_NOTES,
        pulledNotes.nextCursor,
      );
    }
    if (pulledPrefs.nextCursor) {
      await db.runAsync(
        'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        SYNC_KEY_CURSOR_PREFS,
        pulledPrefs.nextCursor,
      );
    }
    await db.runAsync(
      'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      SYNC_KEY_LAST_USER_ID,
      userId,
    );
    await db.runAsync(
      'INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      SYNC_KEY_LAST_SYNCED_AT,
      nowIso,
    );
  });

  if (appliedChanges > 0) {
    notifyDatabaseChanged('sync');
  }

  const pendingCount = await getPendingSyncCount();
  return {
    status: 'synced',
    pulledCount: appliedChanges,
    pushedCount,
    pendingCount,
    lastSyncedAt: nowIso,
    mascotChanged,
  };
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;
let activeSyncUserId: string | null = null;
let queuedSyncUserId: string | null = null;

export async function syncWithSupabase(userId: string): Promise<SyncRunResult> {
  if (activeSyncPromise) {
    if (activeSyncUserId === userId) {
      queuedSyncUserId = userId;
    }
    return activeSyncPromise;
  }

  activeSyncUserId = userId;
  activeSyncPromise = (async () => {
    let lastResult: SyncRunResult;
    try {
      lastResult = await runSyncOnce(userId);
    } catch (cause) {
      const [pendingCount, meta] = await Promise.all([
        getPendingSyncCount().catch(() => 0),
        getSyncMeta().catch(() => ({ lastUserId: null, lastSyncedAt: null })),
      ]);
      const message = cause instanceof Error ? cause.message : String(cause);
      const looksOffline = /network request failed|fetch failed|offline|timeout/i.test(message);
      lastResult = {
        status: looksOffline ? 'offline' : 'error',
        pulledCount: 0,
        pushedCount: 0,
        pendingCount,
        lastSyncedAt: meta.lastSyncedAt,
        mascotChanged: false,
        error: looksOffline ? undefined : message,
      };
    }

    while (queuedSyncUserId && queuedSyncUserId === userId && lastResult.status === 'synced') {
      queuedSyncUserId = null;
      try {
        const followUp = await runSyncOnce(userId);
        lastResult = {
          ...followUp,
          pulledCount: lastResult.pulledCount + followUp.pulledCount,
          pushedCount: lastResult.pushedCount + followUp.pushedCount,
          mascotChanged: lastResult.mascotChanged || followUp.mascotChanged,
        };
      } catch (cause) {
        const [pendingCount, meta] = await Promise.all([
          getPendingSyncCount().catch(() => 0),
          getSyncMeta().catch(() => ({ lastUserId: null, lastSyncedAt: null })),
        ]);
        const message = cause instanceof Error ? cause.message : String(cause);
        const looksOffline = /network request failed|fetch failed|offline|timeout/i.test(message);
        lastResult = {
          status: looksOffline ? 'offline' : 'error',
          pulledCount: lastResult.pulledCount,
          pushedCount: lastResult.pushedCount,
          pendingCount,
          lastSyncedAt: meta.lastSyncedAt,
          mascotChanged: lastResult.mascotChanged,
          error: looksOffline ? undefined : message,
        };
      }
    }

    return lastResult;
  })().finally(() => {
    activeSyncPromise = null;
    activeSyncUserId = null;
    queuedSyncUserId = null;
  });

  return activeSyncPromise;
}

export async function recordSyncUser(userId: string): Promise<void> {
  await setSyncStateValue(SYNC_KEY_LAST_USER_ID, userId);
}
