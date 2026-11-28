import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';

export const page = { flex: 1, backgroundColor: colors.bg };

export function Label({ children, size = 16, color, bold = false, style, onPress, accessibilityLabel }: any) {
  const { palette } = useAppTheme();
  return (
    <Text
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          color: color ?? palette.textPrimary,
          fontSize: size,
          fontFamily: bold ? fonts.bold : fonts.regular,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({ title, onPress, tint, secondary = false }: any) {
  const { palette } = useAppTheme();
  const backgroundColor = secondary ? palette.iconButtonBg : (tint ?? palette.pink);
  const textColor = secondary ? palette.textPrimary : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 18,
        padding: 14,
        alignItems: 'center',
      }}
    >
      <Label bold color={textColor}>
        {title}
      </Label>
    </Pressable>
  );
}

export function Field({ value, onChangeText, placeholder, multiline = false, keyboardType = 'default' }: any) {
  const { palette } = useAppTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={palette.placeholder}
      multiline={multiline}
      keyboardType={keyboardType}
      style={{
        color: palette.textPrimary,
        fontFamily: fonts.regular,
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 14,
        minHeight: 50,
        textAlignVertical: multiline ? 'top' : 'center',
      }}
    />
  );
}

export function Card({ children, style }: any) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        {
          backgroundColor: palette.card,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: 22,
          padding: 16,
          gap: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
