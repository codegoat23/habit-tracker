import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getSetting } from '@/db/habits';

export const HAPTICS_SETTING_KEY = 'haptics';
export const DEFAULT_HAPTICS_SETTING = 'On';

let hapticsEnabled = true;

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export function setHapticsEnabledCache(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export async function initHapticsPreference(): Promise<boolean> {
  try {
    const stored = await getSetting(HAPTICS_SETTING_KEY, DEFAULT_HAPTICS_SETTING);
    hapticsEnabled = stored !== 'Off';
  } catch {
    // Keep current cached preference on transient storage read failure.
  }
  return hapticsEnabled;
}

function runHaptic(
  iosAction: () => Promise<void>,
  androidType: Haptics.AndroidHaptics,
): void {
  if (!hapticsEnabled || Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      void Haptics.performAndroidHapticsAsync(androidType).catch(() => {});
      return;
    }
    if (Platform.OS === 'ios') {
      void iosAction().catch(() => {});
    }
  } catch {
    // Gracefully no-op on platforms or builds without native haptic support.
  }
}

export const haptics = {
  /** Crisp tap when logging a habit check-in. */
  checkIn(): void {
    runHaptic(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
      Haptics.AndroidHaptics.Context_Click,
    );
  },

  /** Celebratory confirmation when a check-in completes a habit's period goal. */
  goalComplete(): void {
    runHaptic(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      Haptics.AndroidHaptics.Confirm,
    );
  },

  /** Subtle release feedback when undoing a check-in. */
  undo(): void {
    runHaptic(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      Haptics.AndroidHaptics.Virtual_Key_Release,
    );
  },

  /** Confirmation feedback for saves and onboarding completion. */
  success(): void {
    runHaptic(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      Haptics.AndroidHaptics.Confirm,
    );
  },

  /** Caution feedback before destructive prompts. */
  warning(): void {
    runHaptic(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
      Haptics.AndroidHaptics.Reject,
    );
  },

  /** Error feedback for validation or failed mutations. */
  error(): void {
    runHaptic(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      Haptics.AndroidHaptics.Reject,
    );
  },

  /** Subtle tick for tab switches, pickers, steppers, swatches, and segments. */
  selection(): void {
    runHaptic(
      () => Haptics.selectionAsync(),
      Haptics.AndroidHaptics.Segment_Tick,
    );
  },

  /** Switch toggle feedback tailored to on/off transitions on Android. */
  toggle(enabled: boolean): void {
    runHaptic(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      enabled ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off,
    );
  },

  /** Light tap for FABs, menus, navigation cards, and refresh actions. */
  light(): void {
    runHaptic(
      () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      Haptics.AndroidHaptics.Virtual_Key,
    );
  },
};
