import { DEFAULT_MASCOT_ID, getMascot } from '@/constants/mascots';
import type { CheckIn } from '@/db/habits';
import { getPeriodProgress } from '@/utils/habit-progress';
import type { BriefingSourceData } from './briefing-data';
import type { HabitCarouselWidgetProps, HabitWidgetItem } from './types';

const FALLBACK_HABIT_COLOR = '#78E06F';
const MAX_WIDGET_HABITS = 20;

function parseHexRgb(hex: string): [number, number, number] {
  const clean = /^#[\da-f]{6}$/i.test(hex) ? hex : FALLBACK_HABIT_COLOR;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

export function blendHex(baseHex: string, accentHex: string, ratio: number): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const [br, bg, bb] = parseHexRgb(baseHex);
  const [ar, ag, ab] = parseHexRgb(accentHex);
  const r = Math.round(br + (ar - br) * clamped);
  const g = Math.round(bg + (ag - bg) * clamped);
  const b = Math.round(bb + (ab - bb) * clamped);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function buildHabitCarouselProps(
  source: BriefingSourceData,
  now: Date = new Date(),
  activeIndex = 0,
): HabitCarouselWidgetProps {
  const mascot = getMascot(source.mascotId || DEFAULT_MASCOT_ID);

  const logsByHabit = new Map<string, CheckIn[]>();
  for (const log of source.logs) {
    let list = logsByHabit.get(log.habit_id);
    if (!list) {
      list = [];
      logsByHabit.set(log.habit_id, list);
    }
    list.push(log);
  }

  const habits: HabitWidgetItem[] = source.habits
    .slice(0, MAX_WIDGET_HABITS)
    .map((habit) => {
      const habitLogs = logsByHabit.get(habit.id) ?? [];
      const progress = getPeriodProgress(habit, habitLogs, now);
      const color = /^#[\da-f]{6}$/i.test(habit.color) ? habit.color : FALLBACK_HABIT_COLOR;

      return {
        id: habit.id,
        title: habit.title,
        description: habit.description,
        color,
        cardBgHex: blendHex('#0E0E11', color, 0.14),
        cardGradientStartHex: blendHex('#0B0B0D', color, 0.06),
        cardGradientEndHex: blendHex('#0E0E11', color, 0.24),
        haloBgHex: blendHex('#16161B', color, 0.24),
        done: progress.done,
        target: progress.target,
        periodPhrase: progress.periodPhrase,
        ratio: progress.ratio,
        percent: progress.percent,
        isDoneToday: progress.isDoneToday,
        isPeriodComplete: progress.isPeriodComplete,
      };
    });

  const safeIndex =
    habits.length > 0 ? ((activeIndex % habits.length) + habits.length) % habits.length : 0;

  return {
    activeIndex: safeIndex,
    habits,
    mascotId: mascot.id,
    mascotLabel: mascot.label,
    mascotUri: source.mascotUri,
    mascotAccent: mascot.accent,
  };
}

export type HabitCarouselTimelinePoint = {
  date: Date;
  props: HabitCarouselWidgetProps;
};

/**
 * Generates iOS WidgetKit timeline entries for now and tomorrow's midnight
 * rollover so daily progress resets automatically at 00:00.
 */
export function buildHabitCarouselTimeline(
  source: BriefingSourceData,
  now: Date = new Date(),
  activeIndex = 0,
): HabitCarouselTimelinePoint[] {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    5,
  );

  return [
    {
      date: now,
      props: buildHabitCarouselProps(source, now, activeIndex),
    },
    {
      date: nextMidnight,
      props: buildHabitCarouselProps(source, nextMidnight, activeIndex),
    },
  ];
}
