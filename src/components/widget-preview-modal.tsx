import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DailyBriefingCardPreview,
  HabitCarouselCardPreview,
  type WidgetPreviewSize,
} from '@/components/widget-preview-cards';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import {
  DEFAULT_DAILY_BRIEFING_PROPS,
  DEFAULT_HABIT_CAROUSEL_PROPS,
  type DailyBriefingWidgetProps,
  type HabitCarouselWidgetProps,
} from '@/widgets/types';
import {
  loadAllWidgetPreviewData,
  syncAllWidgets,
} from '@/widgets/widget-sync';

type WidgetKind = 'briefing' | 'carousel';

const WIDGET_OPTIONS: { id: WidgetKind; label: string }[] = [
  { id: 'briefing', label: 'Daily Briefing' },
  { id: 'carousel', label: 'Habit Focus' },
];

const SIZE_OPTIONS: { id: WidgetPreviewSize; label: string }[] = [
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
  { id: 'small', label: 'Small' },
];

type WidgetPreviewModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function WidgetPreviewModal({ visible, onClose }: WidgetPreviewModalProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [widgetKind, setWidgetKind] = useState<WidgetKind>('carousel');
  const [size, setSize] = useState<WidgetPreviewSize>('medium');
  const [briefingData, setBriefingData] = useState<DailyBriefingWidgetProps>(
    DEFAULT_DAILY_BRIEFING_PROPS,
  );
  const [carouselData, setCarouselData] = useState<HabitCarouselWidgetProps>(
    DEFAULT_HABIT_CAROUSEL_PROPS,
  );
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void loadAllWidgetPreviewData()
      .then((next) => {
        if (!active) return;
        setBriefingData(next.briefing);
        setCarouselData(next.carousel);
      })
      .catch(() => {
        // Keep previous preview data if local read fails transiently.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible]);

  const handleSelectWidget = (kind: WidgetKind) => {
    setWidgetKind(kind);
    setSize(kind === 'briefing' ? 'large' : 'medium');
  };

  const handleSyncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await syncAllWidgets();
      const fresh = await loadAllWidgetPreviewData();
      setBriefingData(fresh.briefing);
      setCarouselData(fresh.carousel);
    } catch {
      // Ignore transient widget refresh failures.
    } finally {
      setSyncing(false);
    }
  };

  const maxSheetHeight = Math.min(760, Math.round(screenHeight * 0.9));
  const previewMaxWidth = Math.max(240, screenWidth - 76);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close widget preview"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sheet,
            {
              maxHeight: maxSheetHeight,
              paddingBottom: Math.max(insets.bottom + 18, 24),
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Home Screen Widgets</Text>
              <Text style={styles.headerSubtitle}>
                {widgetKind === 'carousel'
                  ? 'Swipe or tap arrows to slide through your habits'
                  : 'Live preview using your habits & notes'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color={palette.iconMuted} />
            </Pressable>
          </View>

          <View style={styles.widgetTabsTrack}>
            {WIDGET_OPTIONS.map((option) => {
              const active = widgetKind === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${option.label} widget`}
                  accessibilityState={{ selected: active }}
                  onPress={() => handleSelectWidget(option.id)}
                  style={[styles.widgetTabItem, active && styles.widgetTabItemActive]}
                >
                  <Text
                    style={[
                      styles.widgetTabLabel,
                      active && styles.widgetTabLabelActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.segmentedTrack}>
            {SIZE_OPTIONS.map((option) => {
              const active = size === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${option.label} widget size`}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSize(option.id)}
                  style={[styles.segmentedItem, active && styles.segmentedItemActive]}
                >
                  <Text
                    style={[
                      styles.segmentedLabel,
                      active && styles.segmentedLabelActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.stage}>
              {loading ? (
                <ActivityIndicator color={palette.textPrimary} />
              ) : widgetKind === 'briefing' ? (
                <DailyBriefingCardPreview
                  data={briefingData}
                  size={size}
                  maxWidth={previewMaxWidth}
                />
              ) : (
                <HabitCarouselCardPreview
                  data={carouselData}
                  size={size}
                  maxWidth={previewMaxWidth}
                />
              )}
            </View>
          </ScrollView>

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sync widgets now"
              disabled={syncing}
              onPress={() => void handleSyncNow()}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
            >
              {syncing ? (
                <ActivityIndicator size="small" color={palette.textPrimary} />
              ) : (
                <>
                  <Feather name="refresh-cw" size={15} color={palette.textPrimary} />
                  <Text style={styles.secondaryButtonText}>Sync now</Text>
                </>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={onClose}
              style={({ pressed }) => [styles.doneButton, pressed && styles.pressed]}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.sheetBackdrop,
    },
    sheet: {
      width: '100%',
      backgroundColor: palette.sheetBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: palette.borderCard,
      paddingHorizontal: 20,
      paddingTop: 10,
      gap: 12,
      boxShadow: palette.sheetShadow,
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: palette.sheetHandle,
      marginBottom: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    headerSubtitle: {
      color: palette.textMuted,
      fontSize: 13,
      fontFamily: fonts.regular,
      marginTop: 2,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    widgetTabsTrack: {
      flexDirection: 'row',
      backgroundColor: palette.cardNested,
      borderRadius: 14,
      padding: 4,
      gap: 4,
    },
    widgetTabItem: {
      flex: 1,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    widgetTabItemActive: {
      backgroundColor: palette.cardSelected,
    },
    widgetTabLabel: {
      color: palette.textMuted,
      fontSize: 13.5,
      fontFamily: fonts.semibold,
    },
    widgetTabLabelActive: {
      color: palette.text,
    },
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: palette.cardNested,
      borderRadius: 12,
      padding: 3,
      gap: 4,
    },
    segmentedItem: {
      flex: 1,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentedItemActive: {
      backgroundColor: palette.primaryButtonBg,
    },
    segmentedLabel: {
      color: palette.textMuted,
      fontSize: 12.5,
      fontFamily: fonts.semibold,
    },
    segmentedLabelActive: {
      color: palette.primaryButtonText,
    },
    scrollContent: {
      gap: 14,
      paddingBottom: 4,
    },
    stage: {
      minHeight: 196,
      paddingVertical: 18,
      paddingHorizontal: 12,
      borderRadius: 24,
      backgroundColor: palette.widgetStageBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    secondaryButton: {
      flex: 1,
      height: 46,
      borderRadius: 999,
      backgroundColor: palette.iconButtonBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    secondaryButtonText: {
      color: palette.textPrimary,
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    doneButton: {
      flex: 1,
      height: 46,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneButtonText: {
      color: palette.primaryButtonText,
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    pressed: {
      opacity: 0.74,
    },
  });
}
