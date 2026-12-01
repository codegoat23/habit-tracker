import { HabitCard } from '@/components/habit-card';
import { NoteSheetModal } from '@/components/note-sheet-modal';
import { getDailyMotivation } from '@/constants/daily-motivations';
import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME, getMascot } from '@/constants/mascots';
import { CheckIn, Habit, Note, getSetting, listCheckIns, listHabits, listNotes, onDatabaseMutation } from '@/db/habits';
import { getNoteTintedStyle, type AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppState,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type GridItem =
  | { kind: 'habit'; key: string; habit: Habit; estimatedHeight: number }
  | { kind: 'note'; key: string; note: Note; estimatedHeight: number };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function computeStreak(dates: string[]) {
  const uniqueDays = new Set(dates);
  if (uniqueDays.size === 0) return 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!uniqueDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (uniqueDays.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function estimateTextUnits(text: string) {
  let units = 0;
  for (const char of text) {
    if (char === ' ') units += 0.32;
    else if ('IJL1|!.,'.includes(char)) units += 0.36;
    else if ('MW'.includes(char)) units += 0.9;
    else units += 0.68;
  }
  return Math.max(2.2, units);
}

function estimateNoteHeight(note: Note) {
  const explicitLines = note.body.split('\n');
  const wrappedLines = explicitLines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 20)), 0);
  return 34 + (note.title ? 24 : 0) + wrappedLines * 19;
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [userName, setUserName] = useState(DEFAULT_USER_NAME);
  const [mascotId, setMascotId] = useState(DEFAULT_MASCOT_ID);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<CheckIn[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [streakWidth, setStreakWidth] = useState(68);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [today, setToday] = useState(() => dateKey(new Date()));

  const syncToday = useCallback(() => {
    const next = dateKey(new Date());
    setToday((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncToday();
    });
    return () => sub.remove();
  }, [syncToday]);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const [storedName, storedMascot, activeHabits, checkIns, storedNotes] = await Promise.all([
        getSetting('userName', DEFAULT_USER_NAME),
        getSetting('mascot', DEFAULT_MASCOT_ID),
        listHabits(),
        listCheckIns(),
        listNotes(),
      ]);
      setUserName(storedName.trim() || DEFAULT_USER_NAME);
      setMascotId(storedMascot || DEFAULT_MASCOT_ID);
      setHabits(activeHabits);
      setLogs(checkIns);
      setNotes(storedNotes);
    } catch {
      // Keep current state if local storage read fails transiently.
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { syncToday(); void load(); }, [load, syncToday]));

  useEffect(() => {
    return onDatabaseMutation((source) => {
      if (source === 'sync' || source === 'reset') {
        void load();
      }
    });
  }, [load]);

  const dailyMotivation = useMemo(
    () => getDailyMotivation(new Date(`${today}T12:00:00`)),
    [today],
  );

  const streak = computeStreak(logs.map((log) => log.date));
  const mascot = getMascot(mascotId);
  const mascotSize = Math.min(256, Math.round(screenWidth * 0.62));
  const displayName = userName.toUpperCase();
  const topBarInnerWidth = Math.max(200, screenWidth - 36);
  const nameSlotWidth = Math.max(136, topBarInnerWidth - streakWidth - 16);
  const maxNameFontSize = Math.min(84, Math.round(nameSlotWidth * 0.38));
  const nameFontSize = Math.max(26, Math.min(maxNameFontSize, Math.floor(nameSlotWidth / estimateTextUnits(displayName))));
  const twoColumns = screenWidth >= 355;
  const fabBottom = Math.max(insets.bottom, 12) + 76;

  const gridColumns = useMemo(() => {
    const items: GridItem[] = [
      ...habits.map((habit) => ({
        kind: 'habit' as const,
        key: `habit-${habit.id}`,
        habit,
        estimatedHeight: 190,
      })),
      ...notes.map((note) => ({
        kind: 'note' as const,
        key: `note-${note.id}`,
        note,
        estimatedHeight: estimateNoteHeight(note),
      })),
    ];

    if (!twoColumns) {
      return { left: items, right: [] as GridItem[] };
    }

    const left: GridItem[] = [];
    const right: GridItem[] = [];
    let leftHeight = 0;
    let rightHeight = 0;

    for (const item of items) {
      if (leftHeight <= rightHeight) {
        left.push(item);
        leftHeight += item.estimatedHeight + 12;
      } else {
        right.push(item);
        rightHeight += item.estimatedHeight + 12;
      }
    }

    return { left, right };
  }, [habits, notes, twoColumns]);

  const openNewNote = () => {
    haptics.light();
    setAddMenuOpen(false);
    setEditingNote(null);
    setNoteModalOpen(true);
  };

  const openEditNote = (note: Note) => {
    haptics.light();
    setEditingNote(note);
    setNoteModalOpen(true);
  };

  const openNewHabit = () => {
    haptics.light();
    setAddMenuOpen(false);
    router.push('/habit/new');
  };

  const renderGridItem = (item: GridItem) => {
    if (item.kind === 'habit') {
      return (
        <HabitCard
          key={item.key}
          habit={item.habit}
          logs={logs}
          onChanged={() => load()}
          showHeatmap={false}
          showProgress
          today={today}
          width="100%"
        />
      );
    }

    const { note } = item;
    const hasAccent = /^#[\da-f]{6}$/i.test(note.color);

    return (
      <Pressable
        key={item.key}
        accessibilityRole="button"
        accessibilityLabel={note.title ? `Edit note ${note.title}` : 'Edit note'}
        onPress={() => openEditNote(note)}
        style={({ pressed }) => [
          styles.noteCard,
          hasAccent ? getNoteTintedStyle(note.color, resolvedTheme) : null,
          pressed && styles.pressed,
        ]}
      >
        {note.title ? (
          <View style={styles.noteTitleRow}>
            <View style={[styles.noteDot, { backgroundColor: hasAccent ? note.color : palette.noteDotNeutral }]} />
            <Text numberOfLines={1} style={styles.noteTitle}>{note.title}</Text>
          </View>
        ) : null}
        <Text style={styles.noteBody}>{note.body}</Text>
      </Pressable>
    );
  };

  const hasCards = habits.length > 0 || notes.length > 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top + 10, 22),
            paddingBottom: Math.max(insets.bottom + 148, 166),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              haptics.light();
              void load(true);
            }}
            tintColor={palette.chartGreen}
            colors={[palette.chartGreen]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Current streak ${streak} ${streak === 1 ? 'day' : 'days'}`}
            onLayout={(event) => setStreakWidth(Math.round(event.nativeEvent.layout.width))}
            onPress={() => {
              haptics.light();
              router.navigate('/(tabs)/analysis');
            }}
            style={({ pressed }) => [styles.streakButton, pressed && styles.pressed]}
          >
            <Ionicons name="flame" size={17} color={palette.icon} />
            <Text style={styles.streakCount}>{streak}</Text>
          </Pressable>
        </View>

        <View style={styles.hero}>
          <View style={[styles.nameWrap, { width: nameSlotWidth }]}>
            <Text
              style={[
                styles.userName,
                {
                  fontSize: nameFontSize,
                  lineHeight: Math.round(nameFontSize * 1.05),
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.45}
            >
              {displayName}
            </Text>
          </View>
          <Text style={styles.greeting}>how is your day going?</Text>
          <View style={styles.mascotWrap}>
            <Image
              source={mascot.source}
              contentFit="contain"
              accessibilityLabel={`${mascot.label} mascot`}
              style={{ width: mascotSize, height: mascotSize }}
            />
          </View>
          <Text accessibilityRole="header" style={styles.motivationHeader}>
            {dailyMotivation}
          </Text>
        </View>

        <View style={styles.cardsSection}>
          {!hasCards ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Nothing here yet</Text>
              <Text style={styles.emptyText}>Tap + to add a habit to check in on or a small motivation note.</Text>
            </View>
          ) : twoColumns ? (
            <View style={styles.masonryRow}>
              <View style={styles.masonryColumn}>{gridColumns.left.map(renderGridItem)}</View>
              <View style={styles.masonryColumn}>{gridColumns.right.map(renderGridItem)}</View>
            </View>
          ) : (
            <View style={styles.masonryColumn}>{gridColumns.left.map(renderGridItem)}</View>
          )}
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add habit or note"
        accessibilityState={{ expanded: addMenuOpen }}
        onPress={() => {
          haptics.light();
          setAddMenuOpen((open) => !open);
        }}
        style={({ pressed }) => [styles.addButton, { bottom: fabBottom }, pressed && styles.pressed]}
      >
        <Feather name={addMenuOpen ? 'x' : 'plus'} size={24} color={palette.fabIcon} />
      </Pressable>

      <Modal
        visible={addMenuOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setAddMenuOpen(false)}
      >
        <View style={styles.dropUpBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close add menu"
            onPress={() => setAddMenuOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.dropUpMenu, { bottom: fabBottom + 66 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add habit"
              onPress={openNewHabit}
              style={({ pressed }) => [styles.dropUpItem, pressed && styles.dropUpItemPressed]}
            >
              <View style={styles.dropUpIconWrap}>
                <Feather name="check-circle" size={16} color={palette.icon} />
              </View>
              <Text style={styles.dropUpLabel}>Habit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add note"
              onPress={openNewNote}
              style={({ pressed }) => [styles.dropUpItem, pressed && styles.dropUpItemPressed]}
            >
              <View style={styles.dropUpIconWrap}>
                <Feather name="edit-3" size={16} color={palette.icon} />
              </View>
              <Text style={styles.dropUpLabel}>Note</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close add menu"
            onPress={() => setAddMenuOpen(false)}
            style={({ pressed }) => [styles.addButton, { bottom: fabBottom }, pressed && styles.pressed]}
          >
            <Feather name="x" size={24} color={palette.fabIcon} />
          </Pressable>
        </View>
      </Modal>

      <NoteSheetModal
        visible={noteModalOpen}
        note={editingNote}
        onClose={() => setNoteModalOpen(false)}
        onSaved={() => load()}
      />
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.bg,
    },
    content: {
      paddingHorizontal: 18,
    },
    topBar: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    streakButton: {
      height: 42,
      minWidth: 68,
      paddingHorizontal: 14,
      borderRadius: 21,
      backgroundColor: palette.pillBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    streakCount: {
      color: palette.textPrimary,
      fontSize: 15,
      fontFamily: fonts.semibold,
      fontVariant: ['tabular-nums'],
    },
    pressed: {
      opacity: 0.74,
    },
    hero: {
      alignItems: 'center',
      marginTop: 12,
    },
    nameWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    userName: {
      width: '100%',
      color: palette.text,
      fontFamily: fonts.bold,
      letterSpacing: -1.5,
      textAlign: 'center',
    },
    greeting: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: fonts.regular,
      marginTop: 4,
      textAlign: 'center',
    },
    mascotWrap: {
      marginTop: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    motivationHeader: {
      color: palette.textPrimary,
      fontSize: 20,
      lineHeight: 26,
      fontFamily: fonts.semibold,
      letterSpacing: -0.3,
      textAlign: 'center',
      marginTop: 12,
      paddingHorizontal: 12,
    },
    cardsSection: {
      marginTop: 16,
    },
    masonryRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    masonryColumn: {
      flex: 1,
      gap: 12,
    },
    noteCard: {
      width: '100%',
      padding: 15,
      borderRadius: 26,
      borderWidth: 0.5,
      borderColor: palette.borderCard,
      backgroundColor: palette.card,
      overflow: 'hidden',
      gap: 8,
    },
    noteTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    noteDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    noteTitle: {
      flex: 1,
      color: palette.textPrimary,
      fontSize: 13,
      fontFamily: fonts.semibold,
    },
    noteBody: {
      color: palette.textSecondary,
      fontSize: 13.5,
      lineHeight: 19,
      fontFamily: fonts.regular,
    },
    emptyCard: {
      padding: 20,
      borderRadius: 24,
      gap: 6,
      backgroundColor: palette.cardEmpty,
      borderWidth: 1,
      borderColor: palette.border,
    },
    emptyTitle: {
      color: palette.textPrimary,
      fontSize: 16,
      fontFamily: fonts.semibold,
    },
    emptyText: {
      color: palette.textMuted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: fonts.regular,
    },
    addButton: {
      position: 'absolute',
      right: 19,
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.fabBg,
      boxShadow: palette.fabShadow,
    },
    dropUpBackdrop: {
      flex: 1,
      backgroundColor: palette.menuBackdrop,
    },
    dropUpMenu: {
      position: 'absolute',
      right: 19,
      minWidth: 156,
      padding: 6,
      gap: 4,
      borderRadius: 18,
      backgroundColor: palette.menuBg,
      borderWidth: 1,
      borderColor: palette.menuBorder,
      boxShadow: palette.menuShadow,
      elevation: 12,
    },
    dropUpItem: {
      height: 44,
      paddingHorizontal: 10,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    dropUpItemPressed: {
      backgroundColor: palette.surfaceHover,
    },
    dropUpIconWrap: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dropUpLabel: {
      color: palette.textPrimary,
      fontSize: 15,
      fontFamily: fonts.medium,
    },
  });
}
