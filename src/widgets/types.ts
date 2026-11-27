const DEFAULT_WIDGET_MASCOT_ID = 'jamie';
const DEFAULT_WIDGET_USER_NAME = 'Eric';

export type DailyBriefingWidgetProps = {
  weekdayShort: string;
  monthDay: string;
  year: string;
  shortDate: string;
  greeting: string;
  heroPrompt?: string;
  focusHabitId?: string | null;
  focusHabitTitle?: string | null;
  inspirationText?: string;
  userName: string;
  mascotId: string;
  mascotLabel: string;
  mascotUri: string | null;
  streakIconUri?: string | null;
  accentColor: string;
  mascotAccent: string;
  habitsLeft: number;
  habitsDone: number;
  totalHabits: number;
  notesCount: number;
  closingPrefix: string;
  closingHighlight: string;
  closingSuffix: string;
  streakDays: number;
  completionPercent: number;
};

export type HabitWidgetItem = {
  id: string;
  title: string;
  description: string;
  color: string;
  cardBgHex: string;
  cardGradientStartHex: string;
  cardGradientEndHex: string;
  haloBgHex: string;
  done: number;
  target: number;
  periodPhrase: string;
  ratio: number;
  percent: number;
  isDoneToday: boolean;
  isPeriodComplete: boolean;
};

export type HabitCarouselWidgetProps = {
  activeIndex: number;
  habits: HabitWidgetItem[];
  mascotId: string;
  mascotLabel: string;
  mascotUri: string | null;
  mascotAccent: string;
};

export const WIDGET_ACCENT_COLOR = '#FF5277';

export const DEFAULT_DAILY_BRIEFING_PROPS: DailyBriefingWidgetProps = {
  weekdayShort: 'Today',
  monthDay: 'Daily Briefing',
  year: '',
  shortDate: 'Today',
  greeting: 'Good morning,',
  heroPrompt: 'Drink water,',
  focusHabitId: null,
  focusHabitTitle: 'Drink water',
  inspirationText: 'Make today count.',
  userName: DEFAULT_WIDGET_USER_NAME,
  mascotId: DEFAULT_WIDGET_MASCOT_ID,
  mascotLabel: 'Jamie',
  mascotUri: null,
  streakIconUri: null,
  accentColor: WIDGET_ACCENT_COLOR,
  mascotAccent: '#7CE024',
  habitsLeft: 3,
  habitsDone: 2,
  totalHabits: 5,
  notesCount: 1,
  closingPrefix: 'today. ',
  closingHighlight: 'Make today count.',
  closingSuffix: '',
  streakDays: 0,
  completionPercent: 40,
};

export const DEFAULT_HABIT_CAROUSEL_PROPS: HabitCarouselWidgetProps = {
  activeIndex: 0,
  mascotId: DEFAULT_WIDGET_MASCOT_ID,
  mascotLabel: 'Jamie',
  mascotUri: null,
  mascotAccent: '#7CE024',
  habits: [
    {
      id: 'preview-1',
      title: 'Morning Run',
      description: '20 min easy pace',
      color: '#78E06F',
      cardBgHex: '#1C2A1E',
      cardGradientStartHex: '#111712',
      cardGradientEndHex: '#274028',
      haloBgHex: '#2C462E',
      done: 2,
      target: 3,
      periodPhrase: 'this week',
      ratio: 0.67,
      percent: 67,
      isDoneToday: false,
      isPeriodComplete: false,
    },
  ],
};
