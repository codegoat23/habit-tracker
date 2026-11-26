import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let databasePromise: Promise<SQLiteDatabase> | undefined;

export function getDatabase() {
  databasePromise ??= openDatabaseAsync('habits.db').then(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.withTransactionAsync(async () => {
      await db.execAsync(`CREATE TABLE IF NOT EXISTS habits (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', color TEXT NOT NULL, created_at TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1))); CREATE TABLE IF NOT EXISTS check_ins (id TEXT PRIMARY KEY NOT NULL, habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE, completed_at TEXT NOT NULL, date TEXT NOT NULL, UNIQUE(habit_id,date)); CREATE INDEX IF NOT EXISTS check_ins_habit_date ON check_ins(habit_id,date); CREATE INDEX IF NOT EXISTS check_ins_date ON check_ins(date); CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`);
      const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(habits)');
      if (!columns.some((column) => column.name === 'target_per_week')) {
        await db.execAsync('ALTER TABLE habits ADD COLUMN target_per_week INTEGER NOT NULL DEFAULT 3 CHECK(target_per_week BETWEEN 1 AND 7)');
      }
      await db.execAsync('PRAGMA user_version = 2;');
    });
    return db;
  });
  return databasePromise;
}