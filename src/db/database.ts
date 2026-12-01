import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

let databasePromise: Promise<SQLiteDatabase> | undefined;

const DB_VERSION = 9;

export function getDatabase() {
  databasePromise ??= openDatabaseAsync('habits.db').then(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    if (Platform.OS !== 'web') {
      await db.execAsync('PRAGMA journal_mode = WAL;');
    }
    const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((versionRow?.user_version ?? 0) < DB_VERSION) {
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      try {
        await db.withTransactionAsync(async () => {
          await db.execAsync(`
            CREATE TABLE IF NOT EXISTS habits (
              id TEXT PRIMARY KEY NOT NULL,
              title TEXT NOT NULL,
              description TEXT NOT NULL DEFAULT '',
              color TEXT NOT NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL DEFAULT '',
              deleted_at TEXT,
              dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1)),
              archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
              target_per_week INTEGER NOT NULL DEFAULT 3 CHECK(target_per_week BETWEEN 1 AND 7),
              target_count INTEGER NOT NULL DEFAULT 3 CHECK(target_count >= 1),
              target_period TEXT NOT NULL DEFAULT 'week' CHECK(target_period IN ('day','week','month')),
              reminder_enabled INTEGER NOT NULL DEFAULT 0 CHECK(reminder_enabled IN (0,1)),
              reminder_time TEXT NOT NULL DEFAULT '20:00',
              reminder_interval_hours INTEGER NOT NULL DEFAULT 0 CHECK(reminder_interval_hours >= 0 AND reminder_interval_hours <= 12),
              reminder_weekdays TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS check_ins (
              id TEXT PRIMARY KEY NOT NULL,
              habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
              completed_at TEXT NOT NULL,
              date TEXT NOT NULL,
              updated_at TEXT NOT NULL DEFAULT '',
              deleted_at TEXT,
              dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1))
            );
            CREATE TABLE IF NOT EXISTS app_settings (
              key TEXT PRIMARY KEY NOT NULL,
              value TEXT NOT NULL,
              updated_at TEXT NOT NULL DEFAULT '',
              dirty INTEGER NOT NULL DEFAULT 0 CHECK(dirty IN (0,1))
            );
            CREATE TABLE IF NOT EXISTS notes (
              id TEXT PRIMARY KEY NOT NULL,
              title TEXT NOT NULL DEFAULT '',
              body TEXT NOT NULL,
              color TEXT NOT NULL DEFAULT '',
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              deleted_at TEXT,
              dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1))
            );
            CREATE TABLE IF NOT EXISTS sync_state (
              key TEXT PRIMARY KEY NOT NULL,
              value TEXT NOT NULL
            );
          `);

          const habitColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(habits)');
          if (!habitColumns.some((column) => column.name === 'target_per_week')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN target_per_week INTEGER NOT NULL DEFAULT 3 CHECK(target_per_week BETWEEN 1 AND 7);');
          }
          if (!habitColumns.some((column) => column.name === 'target_count')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN target_count INTEGER NOT NULL DEFAULT 3 CHECK(target_count >= 1);');
            await db.execAsync('UPDATE habits SET target_count = COALESCE(target_per_week, 3);');
          }
          if (!habitColumns.some((column) => column.name === 'target_period')) {
            await db.execAsync("ALTER TABLE habits ADD COLUMN target_period TEXT NOT NULL DEFAULT 'week' CHECK(target_period IN ('day','week','month'));");
          }
          if (!habitColumns.some((column) => column.name === 'reminder_enabled')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 0 CHECK(reminder_enabled IN (0,1));');
          }
          if (!habitColumns.some((column) => column.name === 'reminder_time')) {
            await db.execAsync("ALTER TABLE habits ADD COLUMN reminder_time TEXT NOT NULL DEFAULT '20:00';");
          }
          if (!habitColumns.some((column) => column.name === 'reminder_interval_hours')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN reminder_interval_hours INTEGER NOT NULL DEFAULT 0 CHECK(reminder_interval_hours >= 0 AND reminder_interval_hours <= 12);');
          }
          if (!habitColumns.some((column) => column.name === 'reminder_weekdays')) {
            await db.execAsync("ALTER TABLE habits ADD COLUMN reminder_weekdays TEXT NOT NULL DEFAULT '';");
          }
          if (!habitColumns.some((column) => column.name === 'updated_at')) {
            await db.execAsync("ALTER TABLE habits ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';");
          }
          if (!habitColumns.some((column) => column.name === 'deleted_at')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN deleted_at TEXT;');
          }
          if (!habitColumns.some((column) => column.name === 'dirty')) {
            await db.execAsync('ALTER TABLE habits ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1));');
          }

          const checkInIndexes = await db.getAllAsync<{ name: string; unique: number }>("PRAGMA index_list('check_ins')");
          if (checkInIndexes.some((index) => index.unique === 1)) {
            await db.execAsync(`
              CREATE TABLE check_ins_new (
                id TEXT PRIMARY KEY NOT NULL,
                habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
                completed_at TEXT NOT NULL,
                date TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT '',
                deleted_at TEXT,
                dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1))
              );
              INSERT INTO check_ins_new(id, habit_id, completed_at, date, updated_at, dirty)
              SELECT id, habit_id, completed_at, date, completed_at, 1 FROM check_ins;
              DROP TABLE check_ins;
              ALTER TABLE check_ins_new RENAME TO check_ins;
            `);
          }

          const checkInColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(check_ins)');
          if (!checkInColumns.some((column) => column.name === 'updated_at')) {
            await db.execAsync("ALTER TABLE check_ins ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';");
          }
          if (!checkInColumns.some((column) => column.name === 'deleted_at')) {
            await db.execAsync('ALTER TABLE check_ins ADD COLUMN deleted_at TEXT;');
          }
          if (!checkInColumns.some((column) => column.name === 'dirty')) {
            await db.execAsync('ALTER TABLE check_ins ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1));');
          }

          const noteColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(notes)');
          if (!noteColumns.some((column) => column.name === 'deleted_at')) {
            await db.execAsync('ALTER TABLE notes ADD COLUMN deleted_at TEXT;');
          }
          if (!noteColumns.some((column) => column.name === 'dirty')) {
            await db.execAsync('ALTER TABLE notes ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1 CHECK(dirty IN (0,1));');
          }

          const settingsColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(app_settings)');
          if (!settingsColumns.some((column) => column.name === 'updated_at')) {
            await db.execAsync("ALTER TABLE app_settings ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';");
          }
          if (!settingsColumns.some((column) => column.name === 'dirty')) {
            await db.execAsync('ALTER TABLE app_settings ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0 CHECK(dirty IN (0,1));');
          }

          const nowIso = new Date().toISOString();
          await db.execAsync(`
            UPDATE habits SET target_count = 7 WHERE target_period = 'week' AND target_count > 7;
            UPDATE habits SET target_count = 31 WHERE target_period = 'month' AND target_count > 31;
            UPDATE habits SET updated_at = created_at WHERE updated_at = '';
            UPDATE check_ins SET updated_at = completed_at WHERE updated_at = '';
          `);
          await db.runAsync(
            `UPDATE app_settings
             SET updated_at = ?, dirty = 1
             WHERE key IN ('userName', 'mascot', 'weekStart', 'appearance') AND updated_at = ''`,
            nowIso,
          );

          await db.execAsync(`
            CREATE INDEX IF NOT EXISTS habits_deleted ON habits(deleted_at);
            CREATE INDEX IF NOT EXISTS habits_dirty ON habits(dirty) WHERE dirty = 1;
            CREATE INDEX IF NOT EXISTS check_ins_habit_date ON check_ins(habit_id,date);
            CREATE INDEX IF NOT EXISTS check_ins_habit_completed ON check_ins(habit_id,completed_at DESC);
            CREATE INDEX IF NOT EXISTS check_ins_date ON check_ins(date);
            CREATE INDEX IF NOT EXISTS check_ins_deleted ON check_ins(deleted_at);
            CREATE INDEX IF NOT EXISTS check_ins_dirty ON check_ins(dirty) WHERE dirty = 1;
            CREATE INDEX IF NOT EXISTS notes_updated_at ON notes(updated_at DESC);
            CREATE INDEX IF NOT EXISTS notes_deleted ON notes(deleted_at);
            CREATE INDEX IF NOT EXISTS notes_dirty ON notes(dirty) WHERE dirty = 1;
            CREATE INDEX IF NOT EXISTS app_settings_dirty ON app_settings(dirty) WHERE dirty = 1;
            PRAGMA user_version = ${DB_VERSION};
          `);
        });
      } finally {
        await db.execAsync('PRAGMA foreign_keys = ON;');
      }
    }
    return db;
  }).catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}
