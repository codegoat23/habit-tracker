import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MascotConstellation } from '@/components/onboarding/mascot-constellation';
import {
  DailyBriefingCardPreview,
  HabitCarouselCardPreview,
} from '@/components/widget-preview-cards';
import { DEFAULT_USER_NAME, getMascot } from '@/constants/mascots';
import { ACCENT_COLORS, type AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { rgbaFor } from '@/utils/habit-progress';
import { buildDailyBriefingProps, type BriefingSourceData } from '@/widgets/briefing-data';
import { buildHabitCarouselProps } from '@/widgets/carousel-data';

const WAVING_HAND = require('@/assets/images/hi.png');

const APP_PILLARS = [
  {
    kind: 'icon' as const,
    icon: 'flame' as const,
    color: '#FF9F2E',
    title: 'Daily check-ins & streaks',
  },
  {
    kind: 'progress-ring' as const,
    color: ACCENT_COLORS.blue,
    title: 'Notes & progress insights',
  },
  {
    kind: 'icon' as const,
    icon: 'grid' as const,
    color: ACCENT_COLORS.yellow,
    title: 'Live home screen widgets',
  },
];

function ProgressRingIcon({ color, size = 26 }: { color: string; size?: number }) {
  const strokeWidth = 3.2;
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 1;
  const circumference = 2 * Math.PI * radius;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle
        cx={center}
        cy={center}
        r={radius}
        stroke={rgbaFor(color, 0.24)}
        strokeWidth={strokeWidth}
        fill="none"
      />
      <Circle
        cx={center}
        cy={center}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${circumference}`}
        strokeDashoffset={circumference * 0.28}
        rotation={-90}
        origin={`${center}, ${center}`}
        fill="none"
      />
    </Svg>
  );
}

export function WelcomeStep({ mascotId }: { mascotId: string }) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const mascot = getMascot(mascotId);

  return (
    <View style={styles.stepWrap}>
      <View style={styles.welcomeHero}>
        <View
          style={[
            styles.welcomeGlow,
            { backgroundColor: `${mascot.accent}24` },
          ]}
        />
        <Image
          source={mascot.source}
          contentFit="contain"
          accessibilityLabel={`${mascot.label} mascot`}
          style={styles.welcomeMascot}
        />
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>Build habits{'\n'}that stick</Text>
      </View>

      <View style={styles.pillarsCard}>
        {APP_PILLARS.map((item, idx) => (
          <React.Fragment key={item.title}>
            {idx > 0 ? <View style={styles.pillarDivider} /> : null}
            <View style={styles.pillarRow}>
              <View style={styles.pillarIconWrap}>
                {item.kind === 'progress-ring' ? (
                  <ProgressRingIcon color={item.color} size={26} />
                ) : (
                  <Ionicons name={item.icon} size={26} color={item.color} />
                )}
              </View>
              <Text style={styles.pillarTitle}>{item.title}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

export function NameStep({
  name,
  onChangeName,
  onSubmit,
}: {
  name: string;
  onChangeName: (next: string) => void;
  onSubmit: () => void;
}) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const waveAngle = useSharedValue(0);

  useEffect(() => {
    waveAngle.value = withRepeat(
      withSequence(
        withTiming(10, { duration: 420, easing: Easing.inOut(Easing.quad) }),
        withTiming(-8, { duration: 420, easing: Easing.inOut(Easing.quad) }),
        withTiming(6, { duration: 360, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 360, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1200 }),
      ),
      -1,
      false,
    );
  }, [waveAngle]);

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${waveAngle.value}deg` }],
  }));

  return (
    <View style={styles.stepWrap}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>What should{'\n'}we call you?</Text>
      </View>

      <View style={styles.handWrap}>
        <Animated.View style={handStyle}>
          <Image
            source={WAVING_HAND}
            contentFit="contain"
            accessibilityLabel="Waving hand"
            style={styles.handImage}
          />
        </Animated.View>
      </View>

      <View style={styles.nameFieldWrap}>
        <Text style={styles.inputLabel}>Enter your name...</Text>
        <TextInput
          value={name}
          onChangeText={onChangeName}
          placeholder="Your name"
          placeholderTextColor={palette.placeholder}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={24}
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          style={styles.nameInput}
        />
      </View>
    </View>
  );
}

export function MascotStep({
  selectedMascotId,
  onSelectMascot,
}: {
  selectedMascotId: string;
  onSelectMascot: (mascotId: string) => void;
}) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={styles.stepWrap}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Choose your{'\n'}Mascot</Text>
        <Text style={styles.subtitle}>
          Tap a companion to join you on your home screen and widgets.
        </Text>
      </View>

      <MascotConstellation
        selectedMascotId={selectedMascotId}
        onSelect={onSelectMascot}
      />
    </View>
  );
}

export function WidgetStep({
  name,
  mascotId,
}: {
  name: string;
  mascotId: string;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [widgetKind, setWidgetKind] = useState<'briefing' | 'carousel'>('briefing');

  const previewSource = useMemo<BriefingSourceData>(
    () => ({
      userName: name.trim() || DEFAULT_USER_NAME,
      mascotId,
      mascotUri: null,
      streakIconUri: null,
      habits: [],
      logs: [],
      notes: [],
    }),
    [name, mascotId],
  );

  const briefingProps = useMemo(
    () => buildDailyBriefingProps(previewSource),
    [previewSource],
  );
  const carouselProps = useMemo(
    () => buildHabitCarouselProps(previewSource),
    [previewSource],
  );

  const previewMaxWidth = Math.max(240, screenWidth - 64);

  return (
    <View style={styles.stepWrap}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Add our Widget</Text>
        <Text style={styles.subtitle}>
          Track your daily habits directly from your home screen without even opening the app.
        </Text>
      </View>

      <View style={styles.widgetTabs}>
        {([
          { id: 'briefing', label: 'Daily Briefing' },
          { id: 'carousel', label: 'Habit Focus' },
        ] as const).map((option) => {
          const active = widgetKind === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={`Preview ${option.label} widget`}
              accessibilityState={{ selected: active }}
              onPress={() => setWidgetKind(option.id)}
              style={[styles.widgetTab, active && styles.widgetTabActive]}
            >
              <Text style={[styles.widgetTabText, active && styles.widgetTabTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.widgetStage}>
        {widgetKind === 'briefing' ? (
          <DailyBriefingCardPreview
            data={briefingProps}
            size="medium"
            maxWidth={previewMaxWidth}
          />
        ) : (
          <HabitCarouselCardPreview
            data={carouselProps}
            size="medium"
            maxWidth={previewMaxWidth}
          />
        )}
      </View>
    </View>
  );
}

export function ReadyStep({
  name,
  mascotId,
}: {
  name: string;
  mascotId: string;
}) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const mascot = getMascot(mascotId);
  const displayName = (name.trim() || DEFAULT_USER_NAME).toUpperCase();

  return (
    <View style={styles.stepWrap}>
      <View style={styles.welcomeHero}>
        <View
          style={[
            styles.welcomeGlow,
            { backgroundColor: `${mascot.accent}24` },
          ]}
        />
        <Image
          source={mascot.source}
          contentFit="contain"
          accessibilityLabel={`${mascot.label} mascot`}
          style={styles.welcomeMascot}
        />
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
          {`All set, ${displayName}!`}
        </Text>
        <Text style={styles.subtitle}>
          Welcome aboard. Your profile and widget are ready.
        </Text>
      </View>
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    stepWrap: {
      flex: 1,
      justifyContent: 'center',
      gap: 24,
    },
    headerBlock: {
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 8,
    },
    title: {
      color: palette.text,
      fontSize: 34,
      lineHeight: 40,
      fontFamily: fonts.bold,
      letterSpacing: -0.9,
      textAlign: 'center',
    },
    subtitle: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
      fontFamily: fonts.regular,
      textAlign: 'center',
      maxWidth: 310,
    },
    // Welcome
    welcomeHero: {
      alignItems: 'center',
      justifyContent: 'center',
      height: 176,
    },
    welcomeGlow: {
      position: 'absolute',
      width: 172,
      height: 172,
      borderRadius: 86,
    },
    welcomeMascot: {
      width: 156,
      height: 156,
    },
    pillarsCard: {
      backgroundColor: palette.card,
      borderRadius: 24,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      paddingVertical: 6,
      paddingHorizontal: 16,
    },
    pillarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 15,
    },
    pillarDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: palette.divider,
    },
    pillarIconWrap: {
      width: 30,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pillarTitle: {
      flex: 1,
      color: palette.textPrimary,
      fontSize: 16,
      fontFamily: fonts.semibold,
    },
    // Name
    handWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
    },
    handImage: {
      width: 148,
      height: 148,
    },
    nameFieldWrap: {
      paddingHorizontal: 8,
      gap: 6,
    },
    inputLabel: {
      color: palette.textMuted,
      fontSize: 14,
      fontFamily: fonts.medium,
    },
    nameInput: {
      color: palette.text,
      fontSize: 28,
      fontFamily: fonts.bold,
      letterSpacing: -0.5,
      paddingVertical: 10,
      borderBottomWidth: 1.5,
      borderBottomColor: palette.borderStrong,
    },
    // Widgets
    widgetTabs: {
      flexDirection: 'row',
      backgroundColor: palette.card,
      borderRadius: 14,
      padding: 4,
      gap: 4,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
    },
    widgetTab: {
      flex: 1,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    widgetTabActive: {
      backgroundColor: palette.cardSelected,
    },
    widgetTabText: {
      color: palette.textMuted,
      fontSize: 13.5,
      fontFamily: fonts.semibold,
    },
    widgetTabTextActive: {
      color: palette.text,
    },
    widgetStage: {
      paddingVertical: 18,
      paddingHorizontal: 10,
      borderRadius: 26,
      backgroundColor: palette.widgetStageBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
