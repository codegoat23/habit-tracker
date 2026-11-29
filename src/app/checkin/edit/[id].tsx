import React, { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Label } from '@/components/ui';
import { listCheckIns, updateCheckIn } from '@/db/habits';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';

export default function EditCheckIn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useAppTheme();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  useEffect(() => {
    listCheckIns().then((logs) => {
      const match = logs.find((item) => item.id === id);
      if (match) {
        setDate(match.date);
        setTime(new Date(match.completed_at).toISOString().slice(11, 16));
      }
    });
  }, [id]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 22, paddingTop: 60, gap: 16 }}
    >
      <Label size={27} bold>
        Edit check-in
      </Label>
      <Field value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <Field value={time} onChangeText={setTime} placeholder="HH:MM (24h)" />
      <Button
        title="Save check-in"
        onPress={async () => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            haptics.error();
            return Alert.alert('Invalid date', 'Use YYYY-MM-DD.');
          }
          try {
            await updateCheckIn(id, date, new Date(`${date}T${time || '12:00'}:00`).toISOString());
            haptics.success();
            router.back();
          } catch (e) {
            haptics.error();
            Alert.alert('Could not update', String(e));
          }
        }}
      />
      <Button title="Cancel" secondary onPress={() => router.back()} />
    </ScrollView>
  );
}
