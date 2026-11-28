import { AppIcon, DEFAULT_APP_ICON, type AppIconChange } from '@hzblj/expo-app-icons';
import { getMascot } from '@/constants/mascots';

let queuedIconName: string | null = null;
let activeSync: Promise<AppIconChange> | null = null;

export function getAppIconNameForMascot(mascotId?: string | null): string {
  return getMascot(mascotId).appIconName || DEFAULT_APP_ICON;
}

export function supportsDynamicAppIcon(): boolean {
  try {
    return AppIcon.isSupported();
  } catch {
    return false;
  }
}

async function applyIcon(targetIcon: string): Promise<AppIconChange> {
  try {
    if (!AppIcon.isSupported()) {
      return 'unsupported';
    }
    const available = AppIcon.getAvailableIcons();
    if (!available.includes(targetIcon)) {
      return 'unsupported';
    }
    const currentIcon = await AppIcon.getIcon();
    if (currentIcon === targetIcon) {
      return 'unchanged';
    }
    return await AppIcon.setIcon(targetIcon);
  } catch (error) {
    if (__DEV__) {
      console.warn('[app-icon] Failed to switch app icon:', error);
    }
    return 'unsupported';
  }
}

async function flushIconQueue(): Promise<AppIconChange> {
  try {
    let lastResult: AppIconChange = 'unchanged';
    while (queuedIconName !== null) {
      const nextIcon = queuedIconName;
      queuedIconName = null;
      lastResult = await applyIcon(nextIcon);
    }
    return lastResult;
  } finally {
    activeSync = null;
    if (queuedIconName !== null) {
      activeSync = flushIconQueue();
    }
  }
}

export function syncAppIconWithMascot(mascotId?: string | null): Promise<AppIconChange> {
  queuedIconName = getAppIconNameForMascot(mascotId);

  if (!activeSync) {
    activeSync = flushIconQueue();
  }

  return activeSync;
}
