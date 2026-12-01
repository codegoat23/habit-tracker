-- Offline-first sync schema for Habit Tracker
-- Apply via Supabase Dashboard -> SQL Editor or `supabase db push`.

-- 1. Helper trigger function:
--    - Enforces Last-Write-Wins (LWW) on UPDATE so stale offline pushes never overwrite newer edits.
--    - Always stamps server_updated_at = now() for clock-skew-safe incremental delta pulls.
CREATE OR REPLACE FUNCTION public.sync_prepare_row()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.updated_at < OLD.updated_at THEN
    RETURN OLD;
  END IF;

  NEW.server_updated_at := now();
  RETURN NEW;
END;
$$;

-- 2. Habits table
CREATE TABLE IF NOT EXISTS public.habits (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ,
  server_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived BOOLEAN NOT NULL DEFAULT false,
  target_per_week INTEGER NOT NULL DEFAULT 3 CHECK (target_per_week BETWEEN 1 AND 7),
  target_count INTEGER NOT NULL DEFAULT 3 CHECK (target_count >= 1),
  target_period TEXT NOT NULL DEFAULT 'week' CHECK (target_period IN ('day', 'week', 'month')),
  reminder_enabled BOOLEAN NOT NULL DEFAULT false,
  reminder_time TEXT NOT NULL DEFAULT '20:00',
  reminder_interval_hours INTEGER NOT NULL DEFAULT 0 CHECK (reminder_interval_hours >= 0 AND reminder_interval_hours <= 12),
  reminder_weekdays TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS habits_user_server_updated_idx
  ON public.habits (user_id, server_updated_at);

DROP TRIGGER IF EXISTS habits_sync_prepare ON public.habits;
CREATE TRIGGER habits_sync_prepare
  BEFORE INSERT OR UPDATE ON public.habits
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_prepare_row();

-- 3. Check-ins table
CREATE TABLE IF NOT EXISTS public.check_ins (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  habit_id TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL,
  date TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ,
  server_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, habit_id) REFERENCES public.habits(user_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS check_ins_user_server_updated_idx
  ON public.check_ins (user_id, server_updated_at);

DROP TRIGGER IF EXISTS check_ins_sync_prepare ON public.check_ins;
CREATE TRIGGER check_ins_sync_prepare
  BEFORE INSERT OR UPDATE ON public.check_ins
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_prepare_row();

-- 4. Notes table
CREATE TABLE IF NOT EXISTS public.notes (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ,
  server_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS notes_user_server_updated_idx
  ON public.notes (user_id, server_updated_at);

DROP TRIGGER IF EXISTS notes_sync_prepare ON public.notes;
CREATE TRIGGER notes_sync_prepare
  BEFORE INSERT OR UPDATE ON public.notes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_prepare_row();

-- 5. Synced user preferences table (device-local settings stay on device)
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key TEXT NOT NULL CHECK (key IN ('userName', 'mascot', 'weekStart', 'appearance')),
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  server_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

CREATE INDEX IF NOT EXISTS user_preferences_user_server_updated_idx
  ON public.user_preferences (user_id, server_updated_at);

DROP TRIGGER IF EXISTS user_preferences_sync_prepare ON public.user_preferences;
CREATE TRIGGER user_preferences_sync_prepare
  BEFORE INSERT OR UPDATE ON public.user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_prepare_row();

-- 6. Row Level Security (RLS)
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Habits policies
DROP POLICY IF EXISTS "Users can select own habits" ON public.habits;
CREATE POLICY "Users can select own habits"
  ON public.habits FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own habits" ON public.habits;
CREATE POLICY "Users can insert own habits"
  ON public.habits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own habits" ON public.habits;
CREATE POLICY "Users can update own habits"
  ON public.habits FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own habits" ON public.habits;
CREATE POLICY "Users can delete own habits"
  ON public.habits FOR DELETE
  USING (auth.uid() = user_id);

-- Check-ins policies
DROP POLICY IF EXISTS "Users can select own check_ins" ON public.check_ins;
CREATE POLICY "Users can select own check_ins"
  ON public.check_ins FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own check_ins" ON public.check_ins;
CREATE POLICY "Users can insert own check_ins"
  ON public.check_ins FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own check_ins" ON public.check_ins;
CREATE POLICY "Users can update own check_ins"
  ON public.check_ins FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own check_ins" ON public.check_ins;
CREATE POLICY "Users can delete own check_ins"
  ON public.check_ins FOR DELETE
  USING (auth.uid() = user_id);

-- Notes policies
DROP POLICY IF EXISTS "Users can select own notes" ON public.notes;
CREATE POLICY "Users can select own notes"
  ON public.notes FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own notes" ON public.notes;
CREATE POLICY "Users can insert own notes"
  ON public.notes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notes" ON public.notes;
CREATE POLICY "Users can update own notes"
  ON public.notes FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own notes" ON public.notes;
CREATE POLICY "Users can delete own notes"
  ON public.notes FOR DELETE
  USING (auth.uid() = user_id);

-- User preferences policies
DROP POLICY IF EXISTS "Users can select own user_preferences" ON public.user_preferences;
CREATE POLICY "Users can select own user_preferences"
  ON public.user_preferences FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own user_preferences" ON public.user_preferences;
CREATE POLICY "Users can insert own user_preferences"
  ON public.user_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own user_preferences" ON public.user_preferences;
CREATE POLICY "Users can update own user_preferences"
  ON public.user_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own user_preferences" ON public.user_preferences;
CREATE POLICY "Users can delete own user_preferences"
  ON public.user_preferences FOR DELETE
  USING (auth.uid() = user_id);
