import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { getMascot } from '@/constants/mascots';
import { fonts } from '@/theme/fonts';
import { rgbaFor } from '@/utils/habit-progress';
import type {
  DailyBriefingWidgetProps,
  HabitCarouselWidgetProps,
  HabitWidgetItem,
} from '@/widgets/types';

export type WidgetPreviewSize = 'large' | 'medium' | 'small';

function InlineBadge({ children }: { children: React.ReactNode }) {
  return <View style={styles.inlineBadge}>{children}</View>;
}

export function DailyBriefingCardPreview({
  data,
  size,
  maxWidth,
}: {
  data: DailyBriefingWidgetProps;
  size: WidgetPreviewSize;
  maxWidth: number;
}) {
  const mascot = getMascot(data.mascotId);
  const leftLabel =
    data.habitsLeft === 1 ? '1 habit left' : `${data.habitsLeft} habits left`;
  const notesLabel =
    data.notesCount === 1 ? '1 note' : `${data.notesCount} notes`;
  const streakLabel =
    data.streakDays === 1 ? '1d streak' : `${data.streakDays}d streak`;

  if (size === 'small') {
    const cardSize = Math.min(168, maxWidth);
    return (
      <View style={[styles.widgetCard, styles.widgetCardSmall, { width: cardSize, height: cardSize }]}>
        <View style={styles.smallHeader}>
          <View style={styles.weekdayRowSmall}>
            <Text style={styles.weekdaySmall} numberOfLines={1}>
              {data.weekdayShort}
            </Text>
            <View style={[styles.dotSmall, { backgroundColor: data.accentColor }]} />
          </View>
          <View style={styles.mascotSmallWrap}>
            <Image source={mascot.source} contentFit="contain" style={styles.mascotSmall} />
          </View>
        </View>

        <View style={styles.smallMiddle}>
          <Text style={styles.smallHeroCount} numberOfLines={1}>
            {data.habitsLeft === 0 && data.totalHabits > 0 ? 'All done!' : `${data.habitsLeft} left`}
          </Text>
          <Text style={styles.smallSubtext} numberOfLines={1}>
            {`${data.habitsDone}/${data.totalHabits} habits · ${notesLabel}`}
          </Text>
        </View>

        <View style={styles.smallFooter}>
          <View style={styles.footerItem}>
            <Ionicons name="flame" size={12} color="#FF7A45" />
            <Text style={styles.footerTextSmall}>{`${data.streakDays}d`}</Text>
          </View>
          <View style={styles.footerItem}>
            <Ionicons name="checkmark-circle" size={12} color="#78E06F" />
            <Text style={styles.footerTextSmall}>{`${data.completionPercent}%`}</Text>
          </View>
        </View>
      </View>
    );
  }

  if (size === 'medium') {
    const cardWidth = Math.min(326, maxWidth);
    return (
      <View style={[styles.widgetCard, styles.widgetCardMedium, { width: cardWidth }]}>
        <View style={styles.mediumHeader}>
          <View style={styles.weekdayRowMedium}>
            <Text style={styles.weekdayMedium} numberOfLines={1}>
              {data.weekdayShort}
            </Text>
            <View style={[styles.dotMedium, { backgroundColor: data.accentColor }]} />
          </View>
          <Text style={styles.mediumDate} numberOfLines={1}>
            {data.shortDate}
          </Text>
        </View>

        <View style={styles.mediumBody}>
          <View style={styles.inlineLine}>
            <Text style={styles.mediumMuted}>{data.heroPrompt || data.greeting}</Text>
            <Image source={mascot.source} contentFit="contain" style={styles.mascotMedium} />
            <Text style={styles.mediumHighlight} numberOfLines={1}>
              {`${data.userName}.`}
            </Text>
          </View>

          <View style={styles.inlineLine}>
            <View style={styles.inlineBadgeSm}>
              <Feather name="circle" size={10} color="#D1D1D6" />
            </View>
            <Text style={styles.mediumStatHighlight}>{`${data.habitsLeft} left`}</Text>
            <Text style={styles.mediumStatMuted}>·</Text>
            <View style={styles.inlineBadgeSm}>
              <Feather name="check" size={10} color="#F5F5F7" />
            </View>
            <Text style={styles.mediumStatHighlight}>{`${data.habitsDone} done`}</Text>
            <Text style={styles.mediumStatMuted}>·</Text>
            <Text style={styles.mediumStatMuted} numberOfLines={1}>
              {notesLabel}
            </Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <View style={styles.footerItem}>
            <Ionicons name="flame" size={12} color="#FF7A45" />
            <Text style={styles.footerText}>{streakLabel}</Text>
          </View>
          <View style={styles.footerItem}>
            <Ionicons name="checkmark-circle" size={12} color="#78E06F" />
            <Text style={styles.footerText}>{`${data.completionPercent}% today`}</Text>
          </View>
        </View>
      </View>
    );
  }

  const cardSize = Math.min(316, maxWidth);
  return (
    <View style={[styles.widgetCard, styles.widgetCardLarge, { width: cardSize, height: cardSize }]}>
      <View style={styles.largeHeader}>
        <View style={styles.weekdayRowLarge}>
          <Text style={styles.weekdayLarge} numberOfLines={1}>
            {data.weekdayShort}
          </Text>
          <View style={[styles.dotLarge, { backgroundColor: data.accentColor }]} />
        </View>
        <View style={styles.largeDateBlock}>
          <Text style={styles.largeDateText} numberOfLines={1}>
            {data.monthDay}
          </Text>
          {data.year ? (
            <Text style={styles.largeDateText} numberOfLines={1}>
              {data.year}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.largeBody}>
        <View style={styles.inlineLine}>
          <Text style={styles.largeMuted}>{data.heroPrompt || data.greeting}</Text>
          <Image source={mascot.source} contentFit="contain" style={styles.mascotLarge} />
          <Text style={styles.largeHighlight} numberOfLines={1}>
            {`${data.userName}.`}
          </Text>
        </View>

        <View style={styles.inlineLine}>
          <Text style={styles.largeMuted}>You have</Text>
          <InlineBadge>
            <Feather name="circle" size={11} color="#D1D1D6" />
          </InlineBadge>
          <Text style={styles.largeHighlight} numberOfLines={1}>
            {`${leftLabel},`}
          </Text>
        </View>

        <View style={styles.inlineLine}>
          <InlineBadge>
            <Feather name="check" size={12} color="#F5F5F7" />
          </InlineBadge>
          <Text style={styles.largeHighlight}>{`${data.habitsDone} done`}</Text>
          <Text style={styles.largeMuted}>and</Text>
          <InlineBadge>
            <Feather name="file-text" size={11} color="#D1D1D6" />
          </InlineBadge>
          <Text style={styles.largeHighlight} numberOfLines={1}>
            {notesLabel}
          </Text>
        </View>

        <Text style={styles.largeClosing} numberOfLines={2}>
          <Text style={styles.largeMuted}>{data.closingPrefix}</Text>
          <Text style={styles.largeHighlight}>{data.closingHighlight}</Text>
          {data.closingSuffix ? <Text style={styles.largeMuted}>{data.closingSuffix}</Text> : null}
        </Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.footerItem}>
          <Ionicons name="flame" size={13} color="#FF7A45" />
          <Text style={styles.footerText}>{streakLabel}</Text>
        </View>
        <View style={styles.footerItem}>
          <Ionicons name="checkmark-circle" size={13} color="#78E06F" />
          <Text style={styles.footerText}>{`${data.completionPercent}% today`}</Text>
        </View>
      </View>
    </View>
  );
}

function HabitFocusSingleSlide({
  habit,
  allHabits,
  index,
  total,
  mascotId,
  size,
  cardWidth,
  onPrev,
  onNext,
}: {
  habit: HabitWidgetItem;
  allHabits: HabitWidgetItem[];
  index: number;
  total: number;
  mascotId: string;
  size: WidgetPreviewSize;
  cardWidth: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const mascot = getMascot(mascotId);
  const hasMultiple = total > 1;
  const tintedStyle = {
    borderColor: rgbaFor(habit.color, 0.28),
    backgroundImage: `linear-gradient(135deg, ${rgbaFor(habit.color, 0.06)} 0%, ${rgbaFor(habit.color, 0.14)} 52%, ${rgbaFor(habit.color, 0.26)} 100%)`,
  };

  if (size === 'small') {
    return (
      <View
        style={[
          styles.widgetCard,
          styles.widgetCardSmall,
          styles.habitWidgetBase,
          tintedStyle,
          { width: cardWidth, height: cardWidth },
        ]}
      >
        <View style={styles.habitSmallHeader}>
          <View style={styles.habitTitleRow}>
            <View style={[styles.habitDotSm, { backgroundColor: habit.color }]} />
            <Text style={styles.habitTitleSm} numberOfLines={1}>
              {habit.title}
            </Text>
          </View>
          <Image source={mascot.source} contentFit="contain" style={styles.habitMascotTiny} />
        </View>

        <View style={styles.habitStatWrap}>
          <Text
            style={[styles.habitBigStatSmall, { color: habit.color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text style={styles.habitPeriodSmall} numberOfLines={1}>
            {habit.periodPhrase}
          </Text>
        </View>

        <View style={styles.habitProgressTrack}>
          <View
            style={[
              styles.habitProgressFill,
              { width: `${habit.percent}%`, backgroundColor: habit.color },
            ]}
          />
        </View>

        {hasMultiple ? (
          <View style={styles.carouselControlsRowSpread}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous habit"
              onPress={onPrev}
              style={({ pressed }) => [styles.carouselBtnSm, pressed && styles.pressed]}
            >
              <Feather name="chevron-left" size={12} color="#f5f5f7" />
            </Pressable>
            <Text style={styles.carouselCounter}>{`${index + 1}/${total}`}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next habit"
              onPress={onNext}
              style={({ pressed }) => [styles.carouselBtnSm, pressed && styles.pressed]}
            >
              <Feather name="chevron-right" size={12} color="#f5f5f7" />
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  if (size === 'large') {
    const remaining = Math.max(0, habit.target - habit.done);
    const statusText = habit.isPeriodComplete
      ? 'Goal complete — awesome consistency!'
      : remaining === 1
        ? `1 more to hit your goal ${habit.periodPhrase}.`
        : `${remaining} more to hit your goal ${habit.periodPhrase}.`;

    return (
      <View
        style={[
          styles.widgetCard,
          styles.widgetCardLarge,
          styles.habitWidgetBase,
          tintedStyle,
          { width: cardWidth, height: cardWidth },
        ]}
      >
        <View style={styles.habitLargeTopSplit}>
          <View style={styles.habitLargeLeft}>
            <View style={styles.habitTitleRow}>
              <View style={[styles.habitDotLg, { backgroundColor: habit.color }]} />
              <Text style={styles.habitTitleLg} numberOfLines={1}>
                {habit.title}
              </Text>
            </View>

            <View style={styles.habitStatWrap}>
              <Text
                style={[styles.habitBigStatLarge, { color: habit.color }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {`${habit.done}/${habit.target}`}
              </Text>
              <Text style={styles.habitPeriodMed} numberOfLines={1}>
                {habit.periodPhrase}
              </Text>
            </View>

            <View style={styles.habitProgressTrack}>
              <View
                style={[
                  styles.habitProgressFill,
                  { width: `${habit.percent}%`, backgroundColor: habit.color },
                ]}
              />
            </View>
          </View>

          <View style={[styles.mascotHaloLarge, { backgroundColor: habit.haloBgHex }]}>
            <Image source={mascot.source} contentFit="contain" style={styles.habitMascotLarge} />
          </View>
        </View>

        <Text style={styles.habitStatusLine} numberOfLines={1}>
          {habit.description || statusText}
        </Text>

        {hasMultiple ? (
          <View style={styles.carouselControlsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous habit"
              onPress={onPrev}
              style={({ pressed }) => [styles.carouselBtnLg, pressed && styles.pressed]}
            >
              <Feather name="chevron-left" size={14} color="#f5f5f7" />
            </Pressable>
            <Text style={styles.carouselCounterLg}>{`${index + 1} / ${total}`}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next habit"
              onPress={onNext}
              style={({ pressed }) => [styles.carouselBtnLg, pressed && styles.pressed]}
            >
              <Feather name="chevron-right" size={14} color="#f5f5f7" />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.overviewList}>
          <Text style={styles.overviewHeading}>ALL HABITS</Text>
          {allHabits.slice(0, 3).map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.overviewRow,
                idx === index && styles.overviewRowActive,
              ]}
            >
              <View style={styles.overviewRowLeft}>
                <View style={[styles.overviewDot, { backgroundColor: item.color }]} />
                <Text
                  style={[
                    styles.overviewTitle,
                    idx === index && styles.overviewTitleActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
              </View>
              <Text style={[styles.overviewRatio, { color: item.color }]}>
                {`${item.done}/${item.target}`}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.widgetCard,
        styles.widgetCardMedium,
        styles.habitWidgetBase,
        styles.habitMediumSplit,
        tintedStyle,
        { width: cardWidth },
      ]}
    >
      <View style={styles.habitMediumLeft}>
        <View style={styles.habitTitleRow}>
          <View style={[styles.habitDotMed, { backgroundColor: habit.color }]} />
          <Text style={styles.habitTitleMed} numberOfLines={1}>
            {habit.title}
          </Text>
          {habit.isPeriodComplete ? (
            <Ionicons name="checkmark-circle" size={14} color={habit.color} />
          ) : null}
        </View>

        <View style={styles.habitStatWrap}>
          <Text
            style={[styles.habitBigStatMed, { color: habit.color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text style={styles.habitPeriodMed} numberOfLines={1}>
            {habit.periodPhrase}
          </Text>
        </View>

        <View style={styles.habitProgressTrack}>
          <View
            style={[
              styles.habitProgressFill,
              { width: `${habit.percent}%`, backgroundColor: habit.color },
            ]}
          />
        </View>

        {hasMultiple ? (
          <View style={styles.carouselControlsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous habit"
              onPress={onPrev}
              style={({ pressed }) => [styles.carouselBtnSm, pressed && styles.pressed]}
            >
              <Feather name="chevron-left" size={12} color="#f5f5f7" />
            </Pressable>
            <Text style={styles.carouselCounter}>{`${index + 1} / ${total}`}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next habit"
              onPress={onNext}
              style={({ pressed }) => [styles.carouselBtnSm, pressed && styles.pressed]}
            >
              <Feather name="chevron-right" size={12} color="#f5f5f7" />
            </Pressable>
          </View>
        ) : null}
      </View>

      <View style={[styles.mascotHaloMedium, { backgroundColor: habit.haloBgHex }]}>
        <Image source={mascot.source} contentFit="contain" style={styles.habitMascotMedium} />
      </View>
    </View>
  );
}

export function HabitCarouselCardPreview({
  data,
  size,
  maxWidth,
}: {
  data: HabitCarouselWidgetProps;
  size: WidgetPreviewSize;
  maxWidth: number;
}) {
  const pagerRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const mascot = getMascot(data.mascotId);

  const cardWidth =
    size === 'small'
      ? Math.min(170, maxWidth)
      : size === 'large'
        ? Math.min(316, maxWidth)
        : Math.min(326, maxWidth);

  const total = data.habits.length;
  const resetKey = `${size}:${total}`;
  const [pagerState, setPagerState] = useState({ key: resetKey, index: 0 });
  const activeIndex = pagerState.key === resetKey ? pagerState.index : 0;

  useEffect(() => {
    pagerRef.current?.scrollTo({ x: 0, animated: false });
  }, [resetKey]);

  const goToIndex = useCallback(
    (next: number) => {
      if (total <= 1) return;
      const wrapped = ((next % total) + total) % total;
      setPagerState({ key: resetKey, index: wrapped });
      pagerRef.current?.scrollTo({ x: wrapped * cardWidth, animated: true });
    },
    [total, cardWidth, resetKey],
  );

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (cardWidth <= 0) return;
    const idx = Math.round(event.nativeEvent.contentOffset.x / cardWidth);
    setPagerState({ key: resetKey, index: Math.max(0, Math.min(total - 1, idx)) });
  };

  if (total === 0) {
    return (
      <View
        style={[
          styles.widgetCard,
          styles.widgetCardMedium,
          styles.habitMediumSplit,
          { width: Math.min(326, maxWidth) },
        ]}
      >
        <View style={styles.emptyWidgetLeft}>
          <Text style={styles.emptyWidgetTitle}>No habits yet</Text>
          <Text style={styles.emptyWidgetBody}>
            Add a habit on the Home screen and it will appear here with its progress indicator.
          </Text>
        </View>
        <Image source={mascot.source} contentFit="contain" style={styles.habitMascotEmpty} />
      </View>
    );
  }

  return (
    <View style={styles.carouselPreviewContainer}>
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        style={{ width: cardWidth }}
        contentContainerStyle={styles.carouselPagerContent}
      >
        {data.habits.map((habit, idx) => (
          <HabitFocusSingleSlide
            key={habit.id}
            habit={habit}
            allHabits={data.habits}
            index={idx}
            total={total}
            mascotId={data.mascotId}
            size={size}
            cardWidth={cardWidth}
            onPrev={() => goToIndex(idx - 1)}
            onNext={() => goToIndex(idx + 1)}
          />
        ))}
      </ScrollView>

      {total > 1 ? (
        <View style={styles.dotsRow}>
          {data.habits.slice(0, 7).map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.pageDot,
                idx === activeIndex && [
                  styles.pageDotActive,
                  { backgroundColor: item.color },
                ],
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  widgetCard: {
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    justifyContent: 'space-between',
    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.72)',
  },
  habitWidgetBase: {
    backgroundColor: '#0d0d10',
    overflow: 'hidden',
  },
  widgetCardLarge: {
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  widgetCardMedium: {
    height: 162,
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  widgetCardSmall: {
    borderRadius: 26,
    padding: 14,
  },
  largeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  weekdayRowLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weekdayLarge: {
    color: '#F5F5F7',
    fontSize: 34,
    lineHeight: 38,
    fontFamily: fonts.bold,
    letterSpacing: -0.8,
  },
  dotLarge: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  largeDateBlock: {
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  largeDateText: {
    color: '#7C7C82',
    fontSize: 13.5,
    lineHeight: 17,
    fontFamily: fonts.medium,
  },
  largeBody: {
    gap: 6,
  },
  inlineLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'nowrap',
  },
  inlineBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#242428',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineBadgeSm: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#242428',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotLarge: {
    width: 26,
    height: 26,
  },
  mascotMedium: {
    width: 22,
    height: 22,
  },
  mascotSmallWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1f1f23',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mascotSmall: {
    width: 24,
    height: 24,
  },
  largeMuted: {
    color: '#84848A',
    fontSize: 19,
    lineHeight: 25,
    fontFamily: fonts.medium,
    letterSpacing: -0.3,
  },
  largeHighlight: {
    color: '#F5F5F7',
    fontSize: 19,
    lineHeight: 25,
    fontFamily: fonts.semibold,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  largeClosing: {
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
  },
  mediumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekdayRowMedium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  weekdayMedium: {
    color: '#F5F5F7',
    fontSize: 23,
    fontFamily: fonts.bold,
    letterSpacing: -0.5,
  },
  dotMedium: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mediumDate: {
    color: '#7C7C82',
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  mediumBody: {
    gap: 6,
  },
  mediumMuted: {
    color: '#84848A',
    fontSize: 16,
    fontFamily: fonts.medium,
  },
  mediumHighlight: {
    color: '#F5F5F7',
    fontSize: 16,
    fontFamily: fonts.semibold,
    flexShrink: 1,
  },
  mediumStatHighlight: {
    color: '#F5F5F7',
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
  mediumStatMuted: {
    color: '#84848A',
    fontSize: 14,
    fontFamily: fonts.medium,
    flexShrink: 1,
  },
  smallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekdayRowSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  weekdaySmall: {
    color: '#F5F5F7',
    fontSize: 21,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
  },
  dotSmall: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  smallMiddle: {
    gap: 2,
  },
  smallHeroCount: {
    color: '#F5F5F7',
    fontSize: 22,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
  },
  smallSubtext: {
    color: '#84848A',
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  smallFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerText: {
    color: '#6C6C72',
    fontSize: 12.5,
    fontFamily: fonts.medium,
  },
  footerTextSmall: {
    color: '#6C6C72',
    fontSize: 11.5,
    fontFamily: fonts.medium,
  },
  carouselPreviewContainer: {
    alignItems: 'center',
    gap: 12,
  },
  carouselPagerContent: {
    alignItems: 'center',
  },
  habitMediumSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  habitMediumLeft: {
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
    gap: 4,
  },
  habitLargeTopSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  habitLargeLeft: {
    flex: 1,
    gap: 6,
  },
  habitSmallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  habitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  habitDotSm: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  habitDotMed: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  habitDotLg: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  habitTitleSm: {
    color: '#F5F5F7',
    fontSize: 13,
    fontFamily: fonts.semibold,
    flexShrink: 1,
  },
  habitTitleMed: {
    color: '#F5F5F7',
    fontSize: 14,
    fontFamily: fonts.semibold,
    flexShrink: 1,
  },
  habitTitleLg: {
    color: '#F5F5F7',
    fontSize: 15,
    fontFamily: fonts.semibold,
    flexShrink: 1,
  },
  habitStatWrap: {
    gap: 1,
  },
  habitBigStatSmall: {
    fontSize: 34,
    lineHeight: 38,
    fontFamily: fonts.statNumber,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  habitBigStatMed: {
    fontSize: 42,
    lineHeight: 46,
    fontFamily: fonts.statNumber,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  habitBigStatLarge: {
    fontSize: 48,
    lineHeight: 52,
    fontFamily: fonts.statNumber,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  habitPeriodSmall: {
    color: '#A8A8B0',
    fontSize: 11,
    fontFamily: fonts.medium,
  },
  habitPeriodMed: {
    color: '#A8A8B0',
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  habitProgressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  habitProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  mascotHaloMedium: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotHaloLarge: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitMascotTiny: {
    width: 26,
    height: 26,
  },
  habitMascotMedium: {
    width: 92,
    height: 92,
  },
  habitMascotLarge: {
    width: 96,
    height: 96,
  },
  habitMascotEmpty: {
    width: 78,
    height: 78,
  },
  emptyWidgetLeft: {
    flex: 1,
    gap: 5,
  },
  emptyWidgetTitle: {
    color: '#F5F5F7',
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  emptyWidgetBody: {
    color: '#8E8E93',
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: fonts.regular,
  },
  habitStatusLine: {
    color: '#A8A8B0',
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  carouselControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  carouselControlsRowSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  carouselBtnSm: {
    width: 26,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselBtnLg: {
    width: 30,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselCounter: {
    color: '#A8A8B0',
    fontSize: 11,
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
  carouselCounterLg: {
    color: '#F5F5F7',
    fontSize: 12.5,
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
  overviewList: {
    gap: 5,
  },
  overviewHeading: {
    color: '#8E8E93',
    fontSize: 10.5,
    fontFamily: fonts.semibold,
    letterSpacing: 0.5,
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  overviewRowActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
  },
  overviewRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  overviewDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  overviewTitle: {
    color: '#A8A8B0',
    fontSize: 12,
    fontFamily: fonts.medium,
    flexShrink: 1,
  },
  overviewTitleActive: {
    color: '#F5F5F7',
    fontFamily: fonts.semibold,
  },
  overviewRatio: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  pageDotActive: {
    width: 16,
  },
  pressed: {
    opacity: 0.74,
  },
});
