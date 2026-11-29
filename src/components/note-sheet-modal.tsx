import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Note, deleteNote, saveNote } from '@/db/habits';
import { ACCENT_COLORS, type AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';

const NOTE_SWATCHES = [
  '',
  ACCENT_COLORS.pink,
  ACCENT_COLORS.green,
  ACCENT_COLORS.blue,
  ACCENT_COLORS.yellow,
  ACCENT_COLORS.purple,
];

type NoteSheetModalProps = {
  visible: boolean;
  note: Note | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
};

export function NoteSheetModal({ visible, note, onClose, onSaved }: NoteSheetModalProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [accent, setAccent] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setAccent(note?.color ?? '');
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
  }, [visible, note]);

  const handleSave = async () => {
    if (!body.trim()) {
      haptics.error();
      Alert.alert('Write a note', 'Add a motivation or short note before saving.');
      return;
    }
    setBusy(true);
    try {
      await saveNote({ title, body, color: accent }, note?.id);
      haptics.success();
      await onSaved();
      onClose();
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not save note', String(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!note) return;
    haptics.warning();
    Alert.alert('Delete note?', 'This note will be removed from your home screen.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteNote(note.id);
            haptics.undo();
            await onSaved();
            onClose();
          } catch (cause) {
            haptics.error();
            Alert.alert('Could not delete note', String(cause));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const preferredHeight = Math.max(400, Math.min(540, Math.round(screenHeight * 0.58)));
  const maxHeightAboveKeyboard = Math.max(280, screenHeight - keyboardHeight - insets.top - 16);
  const sheetHeight = Math.min(preferredHeight, maxHeightAboveKeyboard);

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
          accessibilityLabel="Close note editor"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              paddingBottom: keyboardHeight > 0 ? 14 : Math.max(insets.bottom + 16, 22),
            },
          ]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{note ? 'Edit note' : 'New note'}</Text>
            <View style={styles.headerActions}>
              {note ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete note"
                  disabled={busy}
                  onPress={handleDelete}
                  style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                >
                  <Feather name="trash-2" size={17} color={palette.destructive} />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Feather name="x" size={18} color={palette.iconMuted} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title (optional, e.g. Motivation)"
              placeholderTextColor={palette.placeholder}
              style={styles.titleInput}
              returnKeyType="next"
            />

            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Write a small note or motivation…"
              placeholderTextColor={palette.placeholder}
              multiline
              textAlignVertical="top"
              style={styles.bodyInput}
            />
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.swatches}>
              {NOTE_SWATCHES.map((swatch) => {
                const selected = accent === swatch;
                return (
                  <Pressable
                    key={swatch || 'neutral'}
                    accessibilityRole="button"
                    accessibilityLabel={swatch ? `Select ${swatch} note tint` : 'Select neutral note tint'}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      haptics.selection();
                      setAccent(swatch);
                    }}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: swatch || palette.neutralSwatchBg,
                        borderColor: selected ? palette.selectionBorder : palette.swatchBorder,
                      },
                    ]}
                  />
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Saving note' : 'Save note'}
              disabled={busy}
              onPress={() => void handleSave()}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, busy && styles.disabled]}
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
      backgroundColor: palette.sheetBackdropSoft,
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
    },
    headerTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    formScroll: {
      flex: 1,
    },
    formContent: {
      flexGrow: 1,
      gap: 12,
    },
    titleInput: {
      color: palette.textPrimary,
      fontSize: 15,
      fontFamily: fonts.semibold,
      backgroundColor: palette.cardNested,
      borderRadius: 15,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    bodyInput: {
      flex: 1,
      minHeight: 120,
      color: palette.textPrimary,
      fontSize: 15,
      lineHeight: 22,
      fontFamily: fonts.regular,
      backgroundColor: palette.cardNested,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingTop: 2,
    },
    swatches: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    swatch: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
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
