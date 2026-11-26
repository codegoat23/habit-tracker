import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { HabitSheet } from '@/components/habit-sheet';

export default function EditHabit() {
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  return <HabitSheet habitId={id} />;
}
