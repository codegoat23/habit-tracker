import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { saveHabit } from '@/db/habits';
import { Button, Field, Label } from '@/components/ui';
import { colors } from '@/theme/colors';

export default function NewHabit() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(colors.pink);
  const [frequency, setFrequency] = useState('3');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return Alert.alert('Add a title', 'Habit title is required.');
    const target = Number(frequency);
    if (!Number.isInteger(target) || target < 1 || target > 7) return Alert.alert('Check weekly frequency', 'Enter a number from 1 to 7.');
    setBusy(true);
    try {
      await saveHabit({ title, description, color, target_per_week: target });
      router.back();
    } catch (error) {
      Alert.alert('Could not save habit', String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close new habit dialog" onPress={() => router.back()} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center}>
        <Pressable onPress={(event) => event.stopPropagation()} style={styles.modal}>
          <View style={styles.heading}>
            <View style={styles.headingCopy}><Label size={23} bold>New habit</Label><Label size={13} color={colors.muted}>Create a small ritual you can return to.</Label></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.closeButton}><Feather name="x" size={19} color="#ddd" /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <Field value={title} onChangeText={setTitle} placeholder="Habit name" />
            <Field value={description} onChangeText={setDescription} placeholder="Description (optional)" multiline />
            <Label bold>Weekly goal (1–7 days)</Label>
            <Field value={frequency} onChangeText={setFrequency} placeholder="3" keyboardType="number-pad" />
            <Label bold>Accent color</Label>
            <View style={styles.swatches}>{[colors.pink, colors.green, colors.blue, colors.yellow, colors.purple].map((swatch) => (
              <Pressable key={swatch} accessibilityRole="button" accessibilityLabel={`Choose ${swatch} accent`} accessibilityState={{ selected: color === swatch }} onPress={() => setColor(swatch)} style={[styles.swatch, { backgroundColor: swatch, borderColor: color === swatch ? '#fff' : 'transparent' }]} />
            ))}</View>
            <Button title={busy ? 'Saving…' : 'Save habit'} onPress={save} />
            <Button title="Cancel" secondary onPress={() => router.back()} />
          </ScrollView>
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.72)', paddingHorizontal: 22 },
  center: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  modal: { width: '100%', maxWidth: 460, maxHeight: '88%', padding: 20, gap: 18, borderRadius: 28, borderWidth: 1, borderColor: '#343434', backgroundColor: '#111111', boxShadow: '0 16px 60px rgba(0,0,0,0.6)' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headingCopy: { gap: 4, flex: 1 },
  closeButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#252525' },
  form: { gap: 13, paddingBottom: 3 },
  swatches: { flexDirection: 'row', gap: 13, paddingVertical: 2 },
  swatch: { width: 31, height: 31, borderRadius: 16, borderWidth: 2 },
});
