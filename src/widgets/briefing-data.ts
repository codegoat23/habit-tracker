import { getDailyMotivation } from '@/constants/daily-motivations';
import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME, getMascot } from '@/constants/mascots';
import type { CheckIn, Habit, Note } from '@/db/habits';
import { dateKey, getPeriodProgress } from '@/utils/habit-progress';
import { type DailyBriefingWidgetProps, WIDGET_ACCENT_COLOR } from './types';

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const CELEBRATION_PROMPTS = [
  'You crushed it,',
  'All done today,',
  'Way to go,',
] as const;

const STARTER_PROMPTS = [
  'Start a habit,',
  'Build a routine,',
  'Ready to grow,',
] as const;

export type BriefingSourceData = {
  userName: string;
  mascotId: string;
  mascotUri: string | null;
  streakIconUri?: string | null;
  habits: Habit[];
  logs: CheckIn[];
  notes: Note[];
};

export function getGreetingForDate(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

function formatHabitHeroPrompt(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,!?]+$/, '');
  if (!cleaned) return 'Stay focused,';

  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (capitalized.length <= 24) {
    return `${capitalized},`;
  }

  const cut = capitalized.slice(0, 23);
  const lastSpace = cut.lastIndexOf(' ');
  const shortened = lastSpace >= 10 ? cut.slice(0, lastSpace) : cut;
  return `${shortened.trim()}…,`;
}

export function computeOverallStreakAtDate(logs: CheckIn[], now: Date): number {
  const uniqueDays = new Set(logs.map((log) => log.date));
  if (uniqueDays.size === 0) return 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  if (!uniqueDays.has(dateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (uniqueDays.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function buildDailyBriefingProps(
  source: BriefingSourceData,
  now: Date = new Date(),
): DailyBriefingWidgetProps {
  const mascot = getMascot(source.mascotId || DEFAULT_MASCOT_ID);
  const cleanName = source.userName.trim() || DEFAULT_USER_NAME;

  const logsByHabit = new Map<string, CheckIn[]>();
  for (const log of source.logs) {
    let list = logsByHabit.get(log.habit_id);
    if (!list) {
      list = [];
      logsByHabit.set(log.habit_id, list);
    }
    list.push(log);
  }

  let habitsDone = 0;
  let completionSum = 0;
  const dailyIncomplete: Habit[] = [];
  const otherIncomplete: Habit[] = [];

  for (const habit of source.habits) {
    const habitLogs = logsByHabit.get(habit.id) ?? [];
    const progress = getPeriodProgress(habit, habitLogs, now);
    const doneForToday = progress.isDoneToday || progress.isPeriodComplete;
    if (doneForToday) {
      habitsDone += 1;
      completionSum += 1;
    } else {
      if (progress.period === 'day') {
        completionSum += Math.min(1, progress.todayCount / progress.target);
        dailyIncomplete.push(habit);
      } else {
        otherIncomplete.push(habit);
      }
    }
  }

  const totalHabits = source.habits.length;
  const habitsLeft = Math.max(0, totalHabits - habitsDone);
  const completionPercent =
    totalHabits > 0 ? Math.round((completionSum / totalHabits) * 100) : 0;
  const streakDays = computeOverallStreakAtDate(source.logs, now);

  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  const twoHourSlot = Math.floor(now.getHours() / 2);
  const rotationSeed = Math.abs(dayNumber + twoHourSlot);

  const candidates = dailyIncomplete.length > 0 ? dailyIncomplete : otherIncomplete;
  const focusHabit =
    candidates.length > 0 ? candidates[rotationSeed % candidates.length] : null;

  let heroPrompt: string;
  if (focusHabit) {
    heroPrompt = formatHabitHeroPrompt(focusHabit.title);
  } else if (totalHabits === 0) {
    heroPrompt = STARTER_PROMPTS[rotationSeed % STARTER_PROMPTS.length];
  } else {
    heroPrompt = CELEBRATION_PROMPTS[rotationSeed % CELEBRATION_PROMPTS.length];
  }

  const dailyMotivation = getDailyMotivation(now);
  let closingPrefix = 'today. ';
  let closingHighlight = dailyMotivation;
  let closingSuffix = '';
  let inspirationText = dailyMotivation;

  if (totalHabits === 0) {
    closingPrefix = 'today. ';
    closingHighlight = 'Add a habit';
    closingSuffix = ' to get started.';
    inspirationText = 'Add a habit to get started.';
  } else if (habitsLeft === 0) {
    closingPrefix = "today. You're ";
    closingHighlight = 'all caught up';
    closingSuffix = ' for the day.';
    inspirationText = 'All caught up for the day.';
  } else if (habitsLeft === 1) {
    closingPrefix = 'today. ';
    closingHighlight = 'Just 1 left';
    closingSuffix = ' to finish strong.';
    inspirationText = 'Just 1 left — finish strong.';
  } else if (completionPercent >= 50) {
    closingPrefix = "today. You're ";
    closingHighlight = `${completionPercent}% there`;
    closingSuffix = ' — keep going.';
    inspirationText = `${completionPercent}% there — keep going.`;
  }

  const monthIdx = now.getMonth();
  const dayOfMonth = now.getDate();

  return {
    weekdayShort: WEEKDAYS_SHORT[now.getDay()],
    monthDay: `${MONTHS_LONG[monthIdx]} ${dayOfMonth}`,
    year: String(now.getFullYear()),
    shortDate: `${MONTHS_SHORT[monthIdx]} ${dayOfMonth}`,
    greeting: getGreetingForDate(now),
    heroPrompt,
    focusHabitId: focusHabit?.id ?? null,
    focusHabitTitle: focusHabit?.title ?? null,
    inspirationText,
    userName: cleanName,
    mascotId: mascot.id,
    mascotLabel: mascot.label,
    mascotUri: source.mascotUri,
    streakIconUri: source.streakIconUri ?? null,
    accentColor: WIDGET_ACCENT_COLOR,
    mascotAccent: mascot.accent,
    habitsLeft,
    habitsDone,
    totalHabits,
    notesCount: source.notes.length,
    closingPrefix,
    closingHighlight,
    closingSuffix,
    streakDays,
    completionPercent,
  };
}

export type WidgetTimelinePoint = {
  date: Date;
  props: DailyBriefingWidgetProps;
};

/**
 * Generates iOS WidgetKit timeline entries covering today's 2-hour habit
 * spotlight rotation slots and tomorrow's rollover so the widget stays fresh
 * even when the app is not opened.
 */
export function buildDailyBriefingTimeline(
  source: BriefingSourceData,
  now: Date = new Date(),
): WidgetTimelinePoint[] {
  const candidates: Date[] = [now];
  const baseYear = now.getFullYear();
  const baseMonth = now.getMonth();
  const baseDay = now.getDate();

  for (let hour = 2; hour < 24; hour += 2) {
    candidates.push(new Date(baseYear, baseMonth, baseDay, hour, 0, 0));
  }
  candidates.push(
    new Date(baseYear, baseMonth, baseDay + 1, 0, 0, 5),
    new Date(baseYear, baseMonth, baseDay + 1, 8, 0, 0),
    new Date(baseYear, baseMonth, baseDay + 1, 12, 0, 0),
    new Date(baseYear, baseMonth, baseDay + 1, 17, 0, 0),
  );

  const entries: WidgetTimelinePoint[] = [];
  for (const date of candidates) {
    if (entries.length === 0 || date.getTime() > now.getTime()) {
      entries.push({
        date,
        props: buildDailyBriefingProps(source, date),
      });
    }
  }
  return entries;
}
