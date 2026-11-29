import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';
import Feather from '@expo/vector-icons/Feather';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type UserNameModalProps = {
  visible: boolean;
  currentName: string;
  onSave: (nextName: string) => Promise<void> | void;
  onClose: () => void;
};

export function UserNameModal({
  visible,
  currentName,
  onSave,
  onClose,
}: UserNameModalProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [name, setName] = useState(currentName);
  const [busy, setBusy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    setName(currentName);
    setBusy(false);

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, currentName]);

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      haptics.error();
      Alert.alert('Enter a name', 'Please enter the name you want shown on the home screen.');
      return;
    }
    setBusy(true);
    try {
      await onSave(trimmed);
      haptics.success();
      Keyboard.dismiss();
      onClose();
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not save name', String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { paddingBottom: keyboardHeight }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close name editor"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sheet,
            {
              paddingBottom: keyboardHeight > 0 ? 16 : Math.max(insets.bottom + 18, 24),
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>Display Name</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Feather name="x" size={18} color={palette.iconMuted} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            This name is shown at the top of your home screen.
          </Text>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={palette.placeholder}
            autoFocus
            maxLength={24}
            returnKeyType="done"
            onSubmitEditing={() => void handleSave()}
            style={styles.input}
          />

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              onPress={onClose}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Saving name' : 'Save name'}
              disabled={busy}
              onPress={() => void handleSave()}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <Text style={styles.saveButtonText}>{busy ? 'Saving…' : 'Save'}</Text>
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
    subtitle: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.regular,
      marginTop: -4,
    },
    input: {
      color: palette.textPrimary,
      fontSize: 16,
      fontFamily: fonts.semibold,
      backgroundColor: palette.cardNested,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 10,
      paddingTop: 4,
    },
    cancelButton: {
      height: 42,
      paddingHorizontal: 18,
      borderRadius: 999,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      color: palette.textPrimary,
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    saveButton: {
      height: 42,
      paddingHorizontal: 22,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveButtonText: {
      color: palette.primaryButtonText,
      fontSize: 14,
      fontFamily: fonts.bold,
    },
    pressed: {
      opacity: 0.74,
    },
    disabled: {
      opacity: 0.5,
    },
  });
}
