import type { CheckIn, Habit, TargetPeriod } from '@/db/habits';

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;

export type HabitTarget = {
  count: number;
  period: TargetPeriod;
};

export type PeriodProgress = {
  done: number;
  todayCount: number;
  target: number;
  period: TargetPeriod;
  periodPhrase: string;
  ratio: number;
  percent: number;
  label: string;
  shortLabel: string;
  isPeriodComplete: boolean;
};

export type HabitStreakResult = {
  current: number;
  longest: number;
  unit: TargetPeriod;
  unitPlural: string;
};

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function startOfWeek(date: Date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

export function weekKeyFromDate(date: Date) {
  return dateKey(startOfWeek(date));
}

export function weekKeyFromString(dayString: string) {
  const parsed = new Date(`${dayString}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dayString;
  return weekKeyFromDate(parsed);
}

export function monthKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function rgbaFor(color: string, alpha: number) {
  if (!/^#[\da-f]{6}$/i.test(color)) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}, ${alpha})`;
}

export function getHabitTarget(habit?: Pick<Habit, 'target_count' | 'target_period' | 'target_per_week'> | null): HabitTarget {
  const period: TargetPeriod =
    habit?.target_period === 'day' || habit?.target_period === 'week' || habit?.target_period === 'month'
      ? habit.target_period
      : 'week';
  const rawCount = habit?.target_count || habit?.target_per_week || 3;
  const count = Math.min(99, Math.max(1, Math.round(rawCount)));
  return { count, period };
}

export function formatHabitFrequency(count: number, period: TargetPeriod) {
  const times = count === 1 ? '1 time' : `${count} times`;
  const unit = period === 'day' ? 'a day' : period === 'week' ? 'a week' : 'a month';
  return `${times} ${unit}`;
}

export function getPeriodProgress(habit: Habit, habitLogs: CheckIn[], now = new Date()): PeriodProgress {
  const { count: target, period } = getHabitTarget(habit);
  const today = dateKey(now);
  let todayCount = 0;
  let done = 0;

  if (period === 'day') {
    for (const log of habitLogs) {
      if (log.date === today) todayCount += 1;
    }
    done = todayCount;
  } else if (period === 'week') {
    const weekStartDate = startOfWeek(now);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekEndDate.getDate() + 6);
    const weekStart = dateKey(weekStartDate);
    const weekEnd = dateKey(weekEndDate);
    for (const log of habitLogs) {
      if (log.date === today) todayCount += 1;
      if (log.date >= weekStart && log.date <= weekEnd) done += 1;
    }
  } else {
    const currentMonth = monthKeyFromDate(now);
    for (const log of habitLogs) {
      if (log.date === today) todayCount += 1;
      if (log.date.startsWith(currentMonth)) done += 1;
    }
  }

  const ratio = Math.min(1, done / target);
  const percent = Math.round(ratio * 100);
  const periodPhrase = period === 'day' ? 'today' : period === 'week' ? 'this week' : 'this month';
  const shortSuffix = period === 'day' ? 'today' : period === 'week' ? 'wk' : 'mo';

  return {
    done,
    todayCount,
    target,
    period,
    periodPhrase,
    ratio,
    percent,
    label: `${done} / ${target} ${periodPhrase}`,
    shortLabel: `${done}/${target} ${shortSuffix}`,
    isPeriodComplete: done >= target,
  };
}

export function buildHeatmapIntensity(habit: Habit, habitLogs: CheckIn[]) {
  const { count: target, period } = getHabitTarget(habit);
  const countsByDay = new Map<string, number>();
  const countsByWeek = new Map<string, number>();
  const countsByMonth = new Map<string, number>();

  for (const log of habitLogs) {
    countsByDay.set(log.date, (countsByDay.get(log.date) ?? 0) + 1);
    if (period === 'week') {
      const wk = weekKeyFromString(log.date);
      countsByWeek.set(wk, (countsByWeek.get(wk) ?? 0) + 1);
    } else if (period === 'month') {
      const mo = log.date.slice(0, 7);
      countsByMonth.set(mo, (countsByMonth.get(mo) ?? 0) + 1);
    }
  }

  const getCellColor = (date: Date, key: string, future: boolean, accent: string) => {
    if (future) return 'rgba(255, 255, 255, 0.05)';
    const dayCount = countsByDay.get(key) ?? 0;
    if (dayCount <= 0) return 'rgba(255, 255, 255, 0.1)';

    let periodCount = dayCount;
    if (period === 'week') {
      periodCount = countsByWeek.get(weekKeyFromDate(date)) ?? dayCount;
    } else if (period === 'month') {
      periodCount = countsByMonth.get(key.slice(0, 7)) ?? dayCount;
    }

    const ratio = Math.min(1, periodCount / target);
    const alpha = Number((0.26 + 0.74 * ratio).toFixed(3));
    return rgbaFor(accent, alpha);
  };

  return { countsByDay, getCellColor };
}

export function computeHabitStreak(habit: Habit | null, habitLogs: CheckIn[], now = new Date()): HabitStreakResult {
  const { count: target, period } = getHabitTarget(habit);

  if (period === 'day') {
    const countsByDay = new Map<string, number>();
    for (const log of habitLogs) {
      countsByDay.set(log.date, (countsByDay.get(log.date) ?? 0) + 1);
    }
    const qualifyingDays = new Set<string>();
    for (const [day, count] of countsByDay) {
      if (count >= target) qualifyingDays.add(day);
    }

    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    if (!qualifyingDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let current = 0;
    while (qualifyingDays.has(dateKey(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const sortedDays = [...qualifyingDays].sort();
    let longest = 0;
    let run = 0;
    let prevTime: number | null = null;
    for (const day of sortedDays) {
      const time = new Date(`${day}T12:00:00`).getTime();
      run = prevTime !== null && Math.round((time - prevTime) / DAY_MS) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prevTime = time;
    }
    return { current, longest, unit: 'day', unitPlural: 'days' };
  }

  if (period === 'week') {
    const countsByWeek = new Map<string, number>();
    for (const log of habitLogs) {
      const wk = weekKeyFromString(log.date);
      countsByWeek.set(wk, (countsByWeek.get(wk) ?? 0) + 1);
    }
    const qualifyingWeeks = new Set<string>();
    for (const [wk, count] of countsByWeek) {
      if (count >= target) qualifyingWeeks.add(wk);
    }

    const cursor = startOfWeek(now);
    cursor.setHours(12, 0, 0, 0);
    if (!qualifyingWeeks.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 7);
    let current = 0;
    while (qualifyingWeeks.has(dateKey(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 7);
    }

    const sortedWeeks = [...qualifyingWeeks].sort();
    let longest = 0;
    let run = 0;
    let prevTime: number | null = null;
    for (const wk of sortedWeeks) {
      const time = new Date(`${wk}T12:00:00`).getTime();
      run = prevTime !== null && Math.round((time - prevTime) / WEEK_MS) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prevTime = time;
    }
    return { current, longest, unit: 'week', unitPlural: 'wks' };
  }

  const countsByMonth = new Map<string, number>();
  for (const log of habitLogs) {
    const mo = log.date.slice(0, 7);
    countsByMonth.set(mo, (countsByMonth.get(mo) ?? 0) + 1);
  }
  const qualifyingMonths = new Set<string>();
  for (const [mo, count] of countsByMonth) {
    if (count >= target) qualifyingMonths.add(mo);
  }

  const cursor = new Date(now.getFullYear(), now.getMonth(), 1, 12);
  if (!qualifyingMonths.has(monthKeyFromDate(cursor))) cursor.setMonth(cursor.getMonth() - 1);
  let current = 0;
  while (qualifyingMonths.has(monthKeyFromDate(cursor))) {
    current += 1;
    cursor.setMonth(cursor.getMonth() - 1);
  }

  const sortedMonthIndices = [...qualifyingMonths]
    .sort()
    .map((mo) => {
      const [year, month] = mo.split('-').map(Number);
      return year * 12 + (month - 1);
    });
  let longest = 0;
  let run = 0;
  let prevIndex: number | null = null;
  for (const idx of sortedMonthIndices) {
    run = prevIndex !== null && idx - prevIndex === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prevIndex = idx;
  }
  return { current, longest, unit: 'month', unitPlural: 'mos' };
}

export function getDailyCompletionContribution(habit: Habit, dayCount: number) {
  if (dayCount <= 0) return 0;
  const { count: target, period } = getHabitTarget(habit);
  if (period === 'day') return Math.min(1, dayCount / target);
  return 1;
}
