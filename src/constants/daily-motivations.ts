export const DAILY_MOTIVATIONS = [
  // Daily motivation
  'Make today count.',
  'One day at a time.',
  "Let's make progress.",
  'Today is yours.',
  'A fresh start.',
  'Show up for yourself.',
  'Small steps, big changes.',
  'Keep moving forward.',
  'Another day to grow.',
  'Progress starts today.',
  // Consistency-focused
  'Stay consistent.',
  'Keep the promises you make to yourself.',
  'Discipline over motivation.',
  'Build your better self.',
  'Little by little.',
  "Don't break the chain.",
  'Keep showing up.',
  'Your future starts here.',
  // Task-focused
  "Today's priorities.",
  'Your daily goals.',
  "Today's mission.",
  'What matters today?',
  'Time to get things done.',
  'Your focus for today.',
  // Friendly & encouraging
  "Hey, let's get better today.",
  'Ready for another day?',
  'How is your day going?',
  "Let's make it happen.",
  "You've got this.",
  'Be proud of your progress.',
  'Today is another opportunity.',
] as const;

export function getDailyMotivation(date: Date = new Date()): string {
  const localDayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  const index =
    ((localDayNumber % DAILY_MOTIVATIONS.length) + DAILY_MOTIVATIONS.length) %
    DAILY_MOTIVATIONS.length;
  return DAILY_MOTIVATIONS[index];
}
