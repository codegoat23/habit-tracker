import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME, MASCOT_LIST, getMascot } from '@/constants/mascots';
import { getSetting, listCheckIns, listHabits, listNotes } from '@/db/habits';
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';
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

type NativeExpoAssetModule = {
  downloadAsync: (url: string, md5Hash: string | null, type: string) => Promise<string>;
};

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightSync: Promise<{ synced: boolean }> | null = null;
let resyncRequested = false;
let warmedAllMascots = false;
let inFlightWarmup: Promise<void> | null = null;
const inFlightAssetCopies = new Map<string, Promise<string | null>>();

export function isNativeWidgetsAvailable(): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  try {
    return requireOptionalNativeModule('ExpoWidgets') != null;
  } catch {
    return false;
  }
}

function getNativeExpoAssetModule(): NativeExpoAssetModule | null {
  try {
    return requireOptionalNativeModule<NativeExpoAssetModule>('ExpoAsset');
  } catch {
    return null;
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

// eslint-disable-next-line @typescript-eslint/no-require-imports
const WIDGET_STREAK_FLAME_ASSET = require('../../assets/images/widget-streak-flame.png') as number;

function isCopyableFileUri(uri: string): boolean {
  return uri.startsWith('file:') && !uri.startsWith('file:///android_res/');
}

function isAndroidDrawableResourceName(uri: string): boolean {
  return Platform.OS === 'android' && Boolean(uri) && !uri.includes(':');
}

function hasValidFile(file: File): boolean {
  try {
    return file.exists && (file.size ?? 0) > 0;
  } catch {
    return false;
  }
}

async function resolveAssetForWidget(sourceModule: number): Promise<{
  fileUri: string | null;
  verifiedAndroidDrawable: string | null;
}> {
  const asset = Asset.fromModule(sourceModule);

  // In Android standalone/release builds, expo-asset sets `asset.localUri = asset.uri`
  // (a bare drawable resource name like "assets_mascot_caren") and `asset.downloaded = true`.
  // That causes `asset.downloadAsync()` to return immediately without creating a `file://` file,
  // which breaks `new File(localUri).copy(...)`. Calling the native `ExpoAsset.downloadAsync`
  // extracts the Android drawable resource into cache as a real `file://` PNG.
  if (isAndroidDrawableResourceName(asset.uri)) {
    const nativeAsset = getNativeExpoAssetModule();
    if (nativeAsset) {
      const extractedUri = await nativeAsset.downloadAsync(
        asset.uri,
        asset.hash,
        asset.type || 'png',
      );
      if (extractedUri && isCopyableFileUri(extractedUri)) {
        return { fileUri: extractedUri, verifiedAndroidDrawable: asset.uri };
      }
      return { fileUri: null, verifiedAndroidDrawable: null };
    }
    return { fileUri: null, verifiedAndroidDrawable: asset.uri };
  }

  await asset.downloadAsync();
  const candidate = asset.localUri || asset.uri;
  if (!candidate) {
    return { fileUri: null, verifiedAndroidDrawable: null };
  }

  if (candidate.startsWith('file:///android_res/')) {
    const nativeAsset = getNativeExpoAssetModule();
    if (!nativeAsset) {
      return { fileUri: null, verifiedAndroidDrawable: null };
    }
    const extractedUri = await nativeAsset.downloadAsync(
      candidate,
      asset.hash,
      asset.type || 'png',
    );
    return {
      fileUri: extractedUri && isCopyableFileUri(extractedUri) ? extractedUri : null,
      verifiedAndroidDrawable: null,
    };
  }

  if (isAndroidDrawableResourceName(candidate)) {
    const nativeAsset = getNativeExpoAssetModule();
    if (nativeAsset) {
      const extractedUri = await nativeAsset.downloadAsync(
        candidate,
        asset.hash,
        asset.type || 'png',
      );
      if (extractedUri && isCopyableFileUri(extractedUri)) {
        return { fileUri: extractedUri, verifiedAndroidDrawable: candidate };
      }
      return { fileUri: null, verifiedAndroidDrawable: null };
    }
    return { fileUri: null, verifiedAndroidDrawable: candidate };
  }

  if (isCopyableFileUri(candidate)) {
    return { fileUri: candidate, verifiedAndroidDrawable: null };
  }

  return { fileUri: null, verifiedAndroidDrawable: null };
}

async function copyAssetToWidgetsDirectory(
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
    if (hasValidFile(destFile)) {
      return destFile.uri;
    }

    const resolved = await resolveAssetForWidget(sourceModule);
    if (resolved.fileUri) {
      try {
        const sourceFile = new File(resolved.fileUri);
        await sourceFile.copy(destFile, { overwrite: true });
        if (hasValidFile(destFile)) {
          return destFile.uri;
        }
      } catch (copyError) {
        if (__DEV__) {
          console.warn(`[widget-sync] Failed to copy ${fileName} to widgets directory:`, copyError);
        }
        if (resolved.verifiedAndroidDrawable) {
          return resolved.verifiedAndroidDrawable;
        }
        return null;
      }
    }

    return resolved.verifiedAndroidDrawable;
  } catch (error) {
    if (__DEV__) {
      console.warn(`[widget-sync] Failed to prepare widget asset ${fileName}:`, error);
    }
    return null;
  }
}

function ensureAssetInWidgetsDirectory(
  sourceModule: number,
  fileName: string,
): Promise<string | null> {
  const existing = inFlightAssetCopies.get(fileName);
  if (existing) {
    return existing;
  }

  const task = copyAssetToWidgetsDirectory(sourceModule, fileName).finally(() => {
    inFlightAssetCopies.delete(fileName);
  });
  inFlightAssetCopies.set(fileName, task);
  return task;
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

function warmAllMascotAssets(): void {
  if (warmedAllMascots || inFlightWarmup || !isNativeWidgetsAvailable()) {
    return;
  }

  inFlightWarmup = (async () => {
    try {
      const results = await Promise.all(
        MASCOT_LIST.map((mascot) => ensureMascotInWidgetsDirectory(mascot.id)),
      );
      if (results.every((uri) => Boolean(uri))) {
        warmedAllMascots = true;
      }
    } catch {
      // Retry warming on a future widget sync.
    } finally {
      inFlightWarmup = null;
    }
  })();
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

async function runWidgetSyncOnce(): Promise<{ synced: boolean }> {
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

    warmAllMascotAssets();
    return { synced: true };
  } catch (error) {
    if (__DEV__) {
      console.warn('[widget-sync] Failed to sync widgets:', error);
    }
    return { synced: false };
  }
}

export async function syncAllWidgets(): Promise<{ synced: boolean }> {
  if (!isNativeWidgetsAvailable()) {
    return { synced: false };
  }

  if (inFlightSync) {
    resyncRequested = true;
    return inFlightSync;
  }

  inFlightSync = (async () => {
    let lastResult: { synced: boolean } = { synced: false };
    try {
      do {
        resyncRequested = false;
        lastResult = await runWidgetSyncOnce();
      } while (resyncRequested);
      return lastResult;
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
