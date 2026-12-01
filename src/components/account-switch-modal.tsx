import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-provider';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';

export function AccountSwitchModal() {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { accountSwitchPrompt, resolveAccountSwitch } = useAuth();
  const [busyStrategy, setBusyStrategy] = useState<'replace' | 'merge' | 'cancel' | null>(null);

  if (!accountSwitchPrompt) return null;

  const { nextEmail, localSummary } = accountSwitchPrompt;
  const parts: string[] = [];
  if (localSummary.habits > 0) {
    parts.push(`${localSummary.habits} ${localSummary.habits === 1 ? 'habit' : 'habits'}`);
  }
  if (localSummary.checkIns > 0) {
    parts.push(`${localSummary.checkIns} ${localSummary.checkIns === 1 ? 'check-in' : 'check-ins'}`);
  }
  if (localSummary.notes > 0) {
    parts.push(`${localSummary.notes} ${localSummary.notes === 1 ? 'note' : 'notes'}`);
  }
  const summaryLabel = parts.length > 0 ? parts.join(', ') : 'saved preferences';

  const handleAction = async (strategy: 'replace' | 'merge' | 'cancel') => {
    if (busyStrategy) return;
    setBusyStrategy(strategy);
    try {
      if (strategy === 'cancel') {
        haptics.light();
      } else {
        haptics.selection();
      }
      await resolveAccountSwitch(strategy);
    } finally {
      setBusyStrategy(null);
    }
  };

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={() => void handleAction('cancel')}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 18, 24) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.iconWrap}>
            <Ionicons name="swap-horizontal" size={24} color={palette.blue} />
          </View>

          <Text style={styles.title}>Different account detected</Text>
          <Text style={styles.body}>
            This device currently holds local data ({summaryLabel}) from a previous account. How
            would you like to proceed with <Text style={styles.email}>{nextEmail}</Text>?
          </Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={busyStrategy !== null}
              onPress={() => void handleAction('replace')}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
                busyStrategy !== null && styles.disabled,
              ]}
            >
              {busyStrategy === 'replace' ? (
                <ActivityIndicator color={palette.primaryButtonText} />
              ) : (
                <Text style={styles.primaryButtonText}>Replace local data (Recommended)</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busyStrategy !== null}
              onPress={() => void handleAction('merge')}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
                busyStrategy !== null && styles.disabled,
              ]}
            >
              {busyStrategy === 'merge' ? (
                <ActivityIndicator color={palette.textPrimary} />
              ) : (
                <Text style={styles.secondaryButtonText}>Merge local data into this account</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busyStrategy !== null}
              onPress={() => void handleAction('cancel')}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            >
              <Text style={styles.cancelButtonText}>Cancel sign in</Text>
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
      marginBottom: 4,
    },
    iconWrap: {
      alignSelf: 'center',
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: palette.cardNested,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
      textAlign: 'center',
    },
    body: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.regular,
      textAlign: 'center',
    },
    email: {
      color: palette.textPrimary,
      fontFamily: fonts.semibold,
    },
    actions: {
      gap: 10,
      marginTop: 6,
    },
    primaryButton: {
      height: 48,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    primaryButtonText: {
      color: palette.primaryButtonText,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },
    secondaryButton: {
      height: 46,
      borderRadius: 999,
      backgroundColor: palette.cardElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    secondaryButtonText: {
      color: palette.textPrimary,
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    cancelButton: {
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      color: palette.textMuted,
      fontSize: 14,
      fontFamily: fonts.medium,
    },
    pressed: {
      opacity: 0.74,
    },
    disabled: {
      opacity: 0.55,
    },
  });
}
