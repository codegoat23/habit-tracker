import { DEFAULT_MASCOT_ID } from '@/constants/mascots';
import { getPendingSyncCount, getSetting, onDatabaseMutation } from '@/db/habits';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  clearLocalUserData,
  getLocalDataSummary,
  getSyncMeta,
  markAllLocalDataDirtyAndResetCursors,
  syncWithSupabase,
  type LocalDataSummary,
  type SyncRunResult,
  type SyncStatus,
} from '@/sync/sync-engine';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import { setHapticsEnabledCache } from '@/utils/haptics';
import { cancelAllHabitReminders } from '@/utils/notifications';
import { syncAllWidgets } from '@/widgets/widget-sync';
import type { Session, User } from '@supabase/supabase-js';
import * as Network from 'expo-network';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type AccountSwitchPrompt = {
  previousUserId: string;
  nextUserId: string;
  nextEmail: string;
  localSummary: LocalDataSummary;
};

export type AuthContextValue = {
  isConfigured: boolean;
  session: Session | null;
  user: User | null;
  authLoading: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  pendingChangesCount: number;
  accountSwitchPrompt: AccountSwitchPrompt | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; requiresEmailConfirmation: boolean }>;
  resendConfirmationEmail: (email: string) => Promise<{ error: string | null }>;
  signOut: (options?: { clearLocalData?: boolean }) => Promise<void>;
  syncNow: () => Promise<SyncRunResult | null>;
  resolveAccountSwitch: (strategy: 'replace' | 'merge' | 'cancel') => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_MUTATION_SYNC_DEBOUNCE_MS = 2500;
const BACKGROUND_SYNC_INTERVAL_MS = 60_000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingChangesCount, setPendingChangesCount] = useState(0);
  const [accountSwitchPrompt, setAccountSwitchPrompt] = useState<AccountSwitchPrompt | null>(null);

  const sessionRef = useRef<Session | null>(null);
  const accountSwitchRef = useRef<AccountSwitchPrompt | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    accountSwitchRef.current = accountSwitchPrompt;
  }, [accountSwitchPrompt]);

  const refreshPendingAndMeta = useCallback(async () => {
    try {
      const [pending, meta] = await Promise.all([getPendingSyncCount(), getSyncMeta()]);
      setPendingChangesCount(pending);
      setLastSyncedAt(meta.lastSyncedAt);
    } catch {
      // Ignore transient SQLite read failures during startup.
    }
  }, []);

  const executeSync = useCallback(async (userId: string): Promise<SyncRunResult> => {
    setSyncStatus('syncing');
    setSyncError(null);
    const result = await syncWithSupabase(userId);
    setPendingChangesCount(result.pendingCount);
    setLastSyncedAt(result.lastSyncedAt);
    setSyncStatus(result.status);
    setSyncError(result.error ?? null);

    if (result.mascotChanged) {
      void getSetting('mascot', DEFAULT_MASCOT_ID)
        .then((mascot) => syncAppIconWithMascot(mascot))
        .catch(() => { });
      void syncAllWidgets().catch(() => { });
    }

    return result;
  }, []);

  const syncForSession = useCallback(
    async (activeSession: Session): Promise<SyncRunResult | null> => {
      const userId = activeSession.user.id;
      const [meta, summary] = await Promise.all([getSyncMeta(), getLocalDataSummary()]);

      if (meta.lastUserId && meta.lastUserId !== userId && summary.hasAnyData) {
        setAccountSwitchPrompt({
          previousUserId: meta.lastUserId,
          nextUserId: userId,
          nextEmail: activeSession.user.email ?? 'this account',
          localSummary: summary,
        });
        setSyncStatus('idle');
        return null;
      }

      if (!meta.lastUserId && summary.hasAnyData) {
        await markAllLocalDataDirtyAndResetCursors();
      }

      return executeSync(userId);
    },
    [executeSync],
  );

  const syncNow = useCallback(async (): Promise<SyncRunResult | null> => {
    const activeSession = sessionRef.current;
    if (!activeSession || !supabase) return null;
    if (accountSwitchRef.current) return null;
    return syncForSession(activeSession);
  }, [syncForSession]);

  const scheduleDebouncedSync = useCallback(() => {
    if (!sessionRef.current || !supabase || accountSwitchRef.current) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void syncNow();
    }, LOCAL_MUTATION_SYNC_DEBOUNCE_MS);
  }, [syncNow]);

  // Bootstrap Supabase session & subscribe to auth state changes
  useEffect(() => {
    let active = true;

    void Promise.all([getPendingSyncCount(), getSyncMeta()])
      .then(([pending, meta]) => {
        if (!active) return;
        setPendingChangesCount(pending);
        setLastSyncedAt(meta.lastSyncedAt);
      })
      .catch(() => {
        // Ignore transient SQLite read failures during startup.
      });

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const initialSession = data.session ?? null;
        sessionRef.current = initialSession;
        setSession(initialSession);
        setAuthLoading(false);
        if (initialSession) {
          void syncForSession(initialSession);
        }
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: authSubscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      const prevUserId = sessionRef.current?.user.id ?? null;
      sessionRef.current = nextSession;
      setSession(nextSession);

      if (!nextSession) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        accountSwitchRef.current = null;
        setAccountSwitchPrompt(null);
        setSyncStatus('idle');
        setSyncError(null);
        void refreshPendingAndMeta();
        return;
      }

      if (event === 'SIGNED_IN' && nextSession.user.id !== prevUserId) {
        void syncForSession(nextSession);
      }
    });

    return () => {
      active = false;
      authSubscription.subscription.unsubscribe();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [refreshPendingAndMeta, syncForSession]);

  // AppState: token auto-refresh + foreground & periodic background sync
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startPeriodicSync = () => {
      if (intervalId) return;
      intervalId = setInterval(() => {
        if (sessionRef.current && !accountSwitchRef.current) {
          void syncNow();
        }
      }, BACKGROUND_SYNC_INTERVAL_MS);
    };

    const stopPeriodicSync = () => {
      if (!intervalId) return;
      clearInterval(intervalId);
      intervalId = null;
    };

    void client.auth.startAutoRefresh();
    if (AppState.currentState === 'active') {
      startPeriodicSync();
    }

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void client.auth.startAutoRefresh();
        startPeriodicSync();
        if (sessionRef.current && !accountSwitchRef.current) {
          void syncNow();
        }
      } else {
        stopPeriodicSync();
        void client.auth.stopAutoRefresh();
      }
    });

    return () => {
      stopPeriodicSync();
      sub.remove();
      void client.auth.stopAutoRefresh();
    };
  }, [syncNow]);

  // Network reconnect listener
  useEffect(() => {
    if (!supabase) return;
    const sub = Network.addNetworkStateListener((state) => {
      if (!sessionRef.current) return;
      const online = state.isConnected !== false && state.isInternetReachable !== false;
      if (online) {
        if (!accountSwitchRef.current) {
          void syncNow();
        }
      } else {
        setSyncStatus('offline');
      }
    });
    return () => {
      sub.remove();
    };
  }, [syncNow]);

  // Database mutations: update pending badge + schedule debounced push on local writes
  useEffect(() => {
    const unsubscribe = onDatabaseMutation((source) => {
      void getPendingSyncCount()
        .then((count) => setPendingChangesCount(count))
        .catch(() => { });

      if (source === 'local') {
        scheduleDebouncedSync();
      }
    });
    return unsubscribe;
  }, [scheduleDebouncedSync]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Cloud sync is not configured in this build.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (!error && data.session) {
      sessionRef.current = data.session;
      setSession(data.session);
    }
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Cloud sync is not configured in this build.', requiresEmailConfirmation: false };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      return { error: error.message, requiresEmailConfirmation: false };
    }
    if (data.session) {
      sessionRef.current = data.session;
      setSession(data.session);
    }
    return {
      error: null,
      requiresEmailConfirmation: !data.session,
    };
  }, []);

  const resendConfirmationEmail = useCallback(async (email: string) => {
    if (!supabase) {
      return { error: 'Cloud sync is not configured in this build.' };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(
    async (options?: { clearLocalData?: boolean }) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (supabase) {
        try {
          const { error } = await supabase.auth.signOut();
          if (error) {
            await supabase.auth.signOut({ scope: 'local' });
          }
        } catch {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => { });
        }
      }

      setSession(null);
      setAccountSwitchPrompt(null);
      setSyncStatus('idle');
      setSyncError(null);

      if (options?.clearLocalData) {
        await cancelAllHabitReminders().catch(() => { });
        await clearLocalUserData();
        setHapticsEnabledCache(true);
        await syncAppIconWithMascot(DEFAULT_MASCOT_ID).catch(() => { });
        setLastSyncedAt(null);
        setPendingChangesCount(0);
      } else {
        await refreshPendingAndMeta();
      }
    },
    [refreshPendingAndMeta],
  );

  const resolveAccountSwitch = useCallback(
    async (strategy: 'replace' | 'merge' | 'cancel') => {
      const prompt = accountSwitchRef.current;
      if (!prompt) return;

      if (strategy === 'cancel') {
        await signOut({ clearLocalData: false });
        return;
      }

      setAccountSwitchPrompt(null);

      if (strategy === 'replace') {
        await cancelAllHabitReminders().catch(() => { });
        await clearLocalUserData();
        setHapticsEnabledCache(true);
      } else {
        await markAllLocalDataDirtyAndResetCursors();
      }

      await executeSync(prompt.nextUserId);
    },
    [executeSync, signOut],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: isSupabaseConfigured,
      session,
      user: session?.user ?? null,
      authLoading,
      syncStatus,
      lastSyncedAt,
      syncError,
      pendingChangesCount,
      accountSwitchPrompt,
      signIn,
      signUp,
      resendConfirmationEmail,
      signOut,
      syncNow,
      resolveAccountSwitch,
    }),
    [
      session,
      authLoading,
      syncStatus,
      lastSyncedAt,
      syncError,
      pendingChangesCount,
      accountSwitchPrompt,
      signIn,
      signUp,
      resendConfirmationEmail,
      signOut,
      syncNow,
      resolveAccountSwitch,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
