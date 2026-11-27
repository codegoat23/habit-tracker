import { Asset } from 'expo-asset';
import { requireOptionalNativeModule } from 'expo';
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';
import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME, getMascot } from '@/constants/mascots';
import { getSetting, listCheckIns, listHabits, listNotes } from '@/db/habits';
import {
  buildDailyBriefingProps,
  buildDailyBriefingTimeline,
  type BriefingSourceData,
} from './briefing-data';
import { buildHabitCarouselProps, buildHabitCarouselTimeline } from './carousel-data';
import type { DailyBriefingWidgetProps, HabitCarouselWidgetProps } from './types';

type NativeWidgetHandle<T> = {
  updateSnapshot: (props: T) => void;
  updateTimeline: (entries: { date: Date; props: T }[]) => void;
  reload: () => void;
};

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightSync: Promise<{ synced: boolean }> | null = null;

export function isNativeWidgetsAvailable(): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  try {
    return requireOptionalNativeModule('ExpoWidgets') != null;
  } catch {
    return false;
  }
}

function getWidgetsDirectory(): string | null {
  if (!isNativeWidgetsAvailable()) return null;
  try {
    // Lazy require avoids throwing in Expo Go where ExpoWidgets native module is absent.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const widgetsModule = require('expo-widgets') as { widgetsDirectory?: string | null };
    return widgetsModule.widgetsDirectory ?? null;
  } catch {
    return null;
  }
}

function getNativeDailyBriefingWidget(): NativeWidgetHandle<DailyBriefingWidgetProps> | null {
  if (!isNativeWidgetsAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('./DailyBriefingWidget') as {
      default?: NativeWidgetHandle<DailyBriefingWidgetProps>;
    };
    return mod.default ?? null;
  } catch {
    return null;
  }
}

function getNativeHabitCarouselWidget(): NativeWidgetHandle<HabitCarouselWidgetProps> | null {
  if (!isNativeWidgetsAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('./HabitCarouselWidget') as {
      default?: NativeWidgetHandle<HabitCarouselWidgetProps>;
    };
    return mod.default ?? null;
  } catch {
    return null;
  }
}

const WIDGET_STREAK_FLAME_ASSET = require('../../assets/images/widget-streak-flame.png') as number;

async function ensureAssetInWidgetsDirectory(
  sourceModule: number,
  fileName: string,
): Promise<string | null> {
  const dirUri = getWidgetsDirectory();
  if (!dirUri) return null;

  try {
    const targetDir = new Directory(dirUri);
    if (!targetDir.exists) {
      targetDir.create({ intermediates: true, idempotent: true });
    }

    const destFile = new File(targetDir, fileName);
    if (destFile.exists) {
      return destFile.uri;
    }

    const asset = Asset.fromModule(sourceModule);
    await asset.downloadAsync();
    const localUri = asset.localUri;
    if (!localUri) return null;

    const sourceFile = new File(localUri);
    await sourceFile.copy(destFile);
    return destFile.uri;
  } catch {
    return null;
  }
}

async function ensureMascotInWidgetsDirectory(mascotId: string): Promise<string | null> {
  const mascot = getMascot(mascotId);
  if (typeof mascot.source !== 'number') return null;
  return ensureAssetInWidgetsDirectory(mascot.source, `mascot-${mascot.id}.png`);
}

async function ensureStreakIconInWidgetsDirectory(): Promise<string | null> {
  if (typeof WIDGET_STREAK_FLAME_ASSET !== 'number') return null;
  return ensureAssetInWidgetsDirectory(WIDGET_STREAK_FLAME_ASSET, 'widget-streak-flame.png');
}

async function loadBriefingSource(includeSharedAssets: boolean): Promise<BriefingSourceData> {
  const [storedName, storedMascot, habits, logs, notes] = await Promise.all([
    getSetting('userName', DEFAULT_USER_NAME),
    getSetting('mascot', DEFAULT_MASCOT_ID),
    listHabits(),
    listCheckIns(),
    listNotes(),
  ]);

  const mascotId = storedMascot || DEFAULT_MASCOT_ID;
  const [mascotUri, streakIconUri] = includeSharedAssets
    ? await Promise.all([
        ensureMascotInWidgetsDirectory(mascotId),
        ensureStreakIconInWidgetsDirectory(),
      ])
    : [null, null];

  return {
    userName: storedName.trim() || DEFAULT_USER_NAME,
    mascotId,
    mascotUri,
    streakIconUri,
    habits,
    logs,
    notes,
  };
}

export async function loadDailyBriefingData(
  now: Date = new Date(),
): Promise<DailyBriefingWidgetProps> {
  const source = await loadBriefingSource(false);
  return buildDailyBriefingProps(source, now);
}

export async function loadHabitCarouselData(
  now: Date = new Date(),
): Promise<HabitCarouselWidgetProps> {
  const source = await loadBriefingSource(false);
  return buildHabitCarouselProps(source, now);
}

export async function loadAllWidgetPreviewData(now: Date = new Date()): Promise<{
  briefing: DailyBriefingWidgetProps;
  carousel: HabitCarouselWidgetProps;
}> {
  const source = await loadBriefingSource(false);
  return {
    briefing: buildDailyBriefingProps(source, now),
    carousel: buildHabitCarouselProps(source, now),
  };
}

export async function syncAllWidgets(): Promise<{ synced: boolean }> {
  if (!isNativeWidgetsAvailable()) {
    return { synced: false };
  }

  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    try {
      const briefingWidget = getNativeDailyBriefingWidget();
      const carouselWidget = getNativeHabitCarouselWidget();
      if (!briefingWidget && !carouselWidget) return { synced: false };

      const source = await loadBriefingSource(true);
      const now = new Date();

      if (Platform.OS === 'ios') {
        if (briefingWidget) {
          briefingWidget.updateTimeline(buildDailyBriefingTimeline(source, now));
        }
        if (carouselWidget) {
          carouselWidget.updateTimeline(buildHabitCarouselTimeline(source, now));
        }
      } else {
        if (briefingWidget) {
          briefingWidget.updateSnapshot(buildDailyBriefingProps(source, now));
        }
        if (carouselWidget) {
          carouselWidget.updateSnapshot(buildHabitCarouselProps(source, now));
        }
      }

      return { synced: true };
    } catch {
      return { synced: false };
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

export const syncDailyBriefingWidget = syncAllWidgets;

export function scheduleWidgetSync(delayMs = 250): void {
  if (!isNativeWidgetsAvailable()) return;
  if (syncTimer) {
    clearTimeout(syncTimer);
  }
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void syncAllWidgets();
  }, delayMs);
}
