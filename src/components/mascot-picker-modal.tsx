import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MASCOT_LIST, getMascot } from '@/constants/mascots';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { supportsDynamicAppIcon } from '@/utils/app-icon';
import { haptics } from '@/utils/haptics';
import type { AppIconChange } from '@hzblj/expo-app-icons';

type MascotPickerModalProps = {
  visible: boolean;
  selectedMascotId: string;
  iconChangeStatus?: AppIconChange | null;
  onSelect: (mascotId: string) => Promise<void> | void;
  onClose: () => void;
};

export function MascotPickerModal({
  visible,
  selectedMascotId,
  iconChangeStatus,
  onSelect,
  onClose,
}: MascotPickerModalProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const activeMascot = getMascot(selectedMascotId);
  const dynamicIconSupported = supportsDynamicAppIcon();

  const maxSheetHeight = Math.min(640, Math.round(screenHeight * 0.82));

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
          accessibilityLabel="Close mascot picker"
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
            <Text style={styles.headerTitle}>Choose Mascot</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color={palette.iconMuted} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View
              style={[
                styles.heroCard,
                { borderColor: `${activeMascot.accent}40` },
              ]}
            >
              <View
                style={[
                  styles.heroGlow,
                  { backgroundColor: `${activeMascot.accent}22` },
                ]}
              />
              <Image
                source={activeMascot.source}
                contentFit="contain"
                accessibilityLabel={`${activeMascot.label} mascot preview`}
                style={styles.heroImage}
              />
              {dynamicIconSupported && iconChangeStatus === 'scheduled' ? (
                <Text style={styles.iconHint}>
                  App icon will update when you leave the app
                </Text>
              ) : null}
            </View>

            <View style={styles.grid}>
              {Array.from(
                { length: Math.ceil(MASCOT_LIST.length / 3) },
                (_, rowIndex) => MASCOT_LIST.slice(rowIndex * 3, rowIndex * 3 + 3),
              ).map((row, rowIndex) => (
                <View key={rowIndex} style={styles.gridRow}>
                  {row.map((item) => {
                    const selected = item.id === activeMascot.id;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${item.label} mascot`}
                        accessibilityState={{ selected }}
                        onPress={() => {
                          haptics.selection();
                          void onSelect(item.id);
                        }}
                        style={({ pressed }) => [
                          styles.tile,
                          selected && styles.tileSelected,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.tileImageWrap}>
                          <Image
                            source={item.source}
                            contentFit="contain"
                            style={styles.tileImage}
                          />
                          {selected ? <View style={styles.selectedDot} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                  {row.length < 3
                    ? Array.from({ length: 3 - row.length }, (_, emptyIndex) => (
                        <View key={`empty-${emptyIndex}`} style={styles.tileSpacer} />
                      ))
                    : null}
                </View>
              ))}
            </View>
          </ScrollView>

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
      gap: 14,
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
    },
    headerTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollContent: {
      gap: 16,
      paddingBottom: 4,
    },
    heroCard: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 18,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: palette.cardElevated,
      borderWidth: 1,
      overflow: 'hidden',
    },
    heroGlow: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: 75,
    },
    heroImage: {
      width: 144,
      height: 144,
    },
    iconHint: {
      color: palette.textMuted,
      fontSize: 12.5,
      fontFamily: fonts.regular,
      marginTop: 8,
      textAlign: 'center',
    },
    grid: {
      gap: 10,
    },
    gridRow: {
      flexDirection: 'row',
      gap: 10,
    },
    tile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 18,
      backgroundColor: palette.cardElevated,
      borderWidth: 1.5,
      borderColor: palette.borderSubtle,
    },
    tileSpacer: {
      flex: 1,
    },
    tileSelected: {
      borderColor: palette.selectionBorder,
      backgroundColor: palette.cardSelected,
    },
    tileImageWrap: {
      width: 68,
      height: 68,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileImage: {
      width: 64,
      height: 64,
    },
    selectedDot: {
      position: 'absolute',
      left: 0,
      bottom: 0,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: palette.selectionBorder,
    },
    doneButton: {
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
