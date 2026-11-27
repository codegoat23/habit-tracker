import { Circle, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { DEFAULT_DAILY_BRIEFING_PROPS, type DailyBriefingWidgetProps } from './types';

const DailyBriefingWidget = (
  props: DailyBriefingWidgetProps,
  environment: WidgetEnvironment,
) => {
  'widget';

  const bg = '#141416';
  const pillBg = '#242428';
  const textPrimary = '#F5F5F7';
  const textMuted = '#84848A';
  const footerMuted = '#6C6C72';
  const flameColor = '#FF7A45';
  const progressColor = '#78E06F';

  const family = environment.widgetFamily ?? 'systemLarge';
  const leftLabel =
    props.habitsLeft === 1 ? '1 habit left' : `${props.habitsLeft} habits left`;
  const notesLabel =
    props.notesCount === 1 ? '1 note' : `${props.notesCount} notes`;
  const streakLabel =
    props.streakDays === 1 ? '1d streak' : `${props.streakDays}d streak`;
  const heroPrompt = props.heroPrompt || props.greeting;

  if (family === 'systemSmall') {
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          padding({ all: 14 }),
          containerBackground(bg, 'widget'),
          widgetURL('habittracker:///'),
        ]}
      >
        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 22, weight: 'bold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            {props.weekdayShort}
          </Text>
          <Circle
            modifiers={[
              foregroundStyle(props.accentColor),
              frame({ width: 7, height: 7 }),
            ]}
          />
          <Spacer />
          {props.mascotUri ? (
            <Image
              uiImage={props.mascotUri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: 'fit' }),
                frame({ width: 26, height: 26 }),
                clipShape('circle'),
              ]}
            />
          ) : (
            <ZStack
              modifiers={[
                frame({ width: 26, height: 26 }),
                background(pillBg),
                clipShape('circle'),
              ]}
            >
              <Image systemName="sparkles" size={12} color={props.mascotAccent} />
            </ZStack>
          )}
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 22, weight: 'bold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {props.habitsLeft === 0 && props.totalHabits > 0
              ? 'All done!'
              : `${props.habitsLeft} left`}
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            {`${props.habitsDone}/${props.totalHabits} habits · ${notesLabel}`}
          </Text>
        </VStack>

        <Spacer />

        <HStack alignment="center" spacing={6}>
          <Image systemName="flame.fill" size={12} color={flameColor} />
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium' }),
              foregroundStyle(footerMuted),
              lineLimit(1),
            ]}
          >
            {`${props.streakDays}d`}
          </Text>
          <Spacer />
          <Image systemName="checkmark.circle.fill" size={12} color={progressColor} />
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium' }),
              foregroundStyle(footerMuted),
              lineLimit(1),
            ]}
          >
            {`${props.completionPercent}%`}
          </Text>
        </HStack>
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          padding({ horizontal: 18, vertical: 15 }),
          containerBackground(bg, 'widget'),
          widgetURL('habittracker:///'),
        ]}
      >
        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 24, weight: 'bold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            {props.weekdayShort}
          </Text>
          <Circle
            modifiers={[
              foregroundStyle(props.accentColor),
              frame({ width: 8, height: 8 }),
            ]}
          />
          <Spacer />
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            {props.shortDate}
          </Text>
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={6}>
          <HStack alignment="center" spacing={6}>
            <Text
              modifiers={[
                font({ size: 17, weight: 'medium' }),
                foregroundStyle(textMuted),
                lineLimit(1),
              ]}
            >
              {heroPrompt}
            </Text>
            {props.mascotUri ? (
              <Image
                uiImage={props.mascotUri}
                modifiers={[
                  resizable(),
                  aspectRatio({ contentMode: 'fit' }),
                  frame({ width: 22, height: 22 }),
                  clipShape('circle'),
                ]}
              />
            ) : (
              <ZStack
                modifiers={[
                  frame({ width: 22, height: 22 }),
                  background(pillBg),
                  clipShape('circle'),
                ]}
              >
                <Image systemName="sparkles" size={11} color={props.mascotAccent} />
              </ZStack>
            )}
            <Text
              modifiers={[
                font({ size: 17, weight: 'semibold' }),
                foregroundStyle(textPrimary),
                lineLimit(1),
                minimumScaleFactor(0.8),
              ]}
            >
              {`${props.userName}.`}
            </Text>
          </HStack>

          <HStack alignment="center" spacing={5}>
            <ZStack
              modifiers={[
                frame({ width: 20, height: 20 }),
                background(pillBg),
                clipShape('roundedRectangle', 6),
              ]}
            >
              <Image systemName="circle.dashed" size={11} color="#D1D1D6" />
            </ZStack>
            <Text
              modifiers={[
                font({ size: 15, weight: 'semibold' }),
                foregroundStyle(textPrimary),
                lineLimit(1),
                minimumScaleFactor(0.8),
              ]}
            >
              {`${props.habitsLeft} left`}
            </Text>
            <Text
              modifiers={[
                font({ size: 15, weight: 'medium' }),
                foregroundStyle(textMuted),
              ]}
            >
              ·
            </Text>
            <ZStack
              modifiers={[
                frame({ width: 20, height: 20 }),
                background(pillBg),
                clipShape('roundedRectangle', 6),
              ]}
            >
              <Image systemName="checkmark" size={10} color={textPrimary} />
            </ZStack>
            <Text
              modifiers={[
                font({ size: 15, weight: 'semibold' }),
                foregroundStyle(textPrimary),
                lineLimit(1),
                minimumScaleFactor(0.8),
              ]}
            >
              {`${props.habitsDone} done`}
            </Text>
            <Text
              modifiers={[
                font({ size: 15, weight: 'medium' }),
                foregroundStyle(textMuted),
              ]}
            >
              ·
            </Text>
            <Text
              modifiers={[
                font({ size: 15, weight: 'medium' }),
                foregroundStyle(textMuted),
                lineLimit(1),
              ]}
            >
              {notesLabel}
            </Text>
          </HStack>
        </VStack>

        <Spacer />

        <HStack alignment="center" spacing={14}>
          <HStack alignment="center" spacing={4}>
            <Image systemName="flame.fill" size={12} color={flameColor} />
            <Text
              modifiers={[
                font({ size: 12, weight: 'medium' }),
                foregroundStyle(footerMuted),
                lineLimit(1),
              ]}
            >
              {streakLabel}
            </Text>
          </HStack>
          <HStack alignment="center" spacing={4}>
            <Image systemName="checkmark.circle.fill" size={12} color={progressColor} />
            <Text
              modifiers={[
                font({ size: 12, weight: 'medium' }),
                foregroundStyle(footerMuted),
                lineLimit(1),
              ]}
            >
              {`${props.completionPercent}% today`}
            </Text>
          </HStack>
          <Spacer />
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        padding({ horizontal: 20, vertical: 18 }),
        containerBackground(bg, 'widget'),
        widgetURL('habittracker:///'),
      ]}
    >
      <HStack alignment="top" spacing={8}>
        <HStack alignment="center" spacing={8}>
          <Text
            modifiers={[
              font({ size: 34, weight: 'bold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            {props.weekdayShort}
          </Text>
          <Circle
            modifiers={[
              foregroundStyle(props.accentColor),
              frame({ width: 9, height: 9 }),
            ]}
          />
        </HStack>
        <Spacer />
        <VStack alignment="trailing" spacing={1}>
          <Text
            modifiers={[
              font({ size: 14, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            {props.monthDay}
          </Text>
          {props.year ? (
            <Text
              modifiers={[
                font({ size: 14, weight: 'medium' }),
                foregroundStyle(textMuted),
                lineLimit(1),
              ]}
            >
              {props.year}
            </Text>
          ) : null}
        </VStack>
      </HStack>

      <Spacer />

      <VStack alignment="leading" spacing={7}>
        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 21, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {props.greeting}
          </Text>
          {props.mascotUri ? (
            <Image
              uiImage={props.mascotUri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: 'fit' }),
                frame({ width: 26, height: 26 }),
                clipShape('circle'),
              ]}
            />
          ) : (
            <ZStack
              modifiers={[
                frame({ width: 26, height: 26 }),
                background(pillBg),
                clipShape('circle'),
              ]}
            >
              <Image systemName="sparkles" size={13} color={props.mascotAccent} />
            </ZStack>
          )}
          <Text
            modifiers={[
              font({ size: 21, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
              minimumScaleFactor(0.75),
            ]}
          >
            {`${props.userName}.`}
          </Text>
        </HStack>

        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 21, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            You have
          </Text>
          <ZStack
            modifiers={[
              frame({ width: 24, height: 24 }),
              background(pillBg),
              clipShape('roundedRectangle', 7),
            ]}
          >
            <Image systemName="circle.dashed" size={12} color="#D1D1D6" />
          </ZStack>
          <Text
            modifiers={[
              font({ size: 21, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {`${leftLabel},`}
          </Text>
        </HStack>

        <HStack alignment="center" spacing={6}>
          <ZStack
            modifiers={[
              frame({ width: 24, height: 24 }),
              background(pillBg),
              clipShape('roundedRectangle', 7),
            ]}
          >
            <Image systemName="checkmark" size={12} color={textPrimary} />
          </ZStack>
          <Text
            modifiers={[
              font({ size: 21, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
              minimumScaleFactor(0.85),
            ]}
          >
            {`${props.habitsDone} done`}
          </Text>
          <Text
            modifiers={[
              font({ size: 21, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            and
          </Text>
          <ZStack
            modifiers={[
              frame({ width: 24, height: 24 }),
              background(pillBg),
              clipShape('roundedRectangle', 7),
            ]}
          >
            <Image systemName="note.text" size={12} color="#D1D1D6" />
          </ZStack>
          <Text
            modifiers={[
              font({ size: 21, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {notesLabel}
          </Text>
        </HStack>

        <Text
          modifiers={[
            font({ size: 21, weight: 'medium' }),
            lineLimit(2),
            minimumScaleFactor(0.85),
          ]}
        >
          <Text modifiers={[foregroundStyle(textMuted)]}>{props.closingPrefix}</Text>
          <Text
            modifiers={[
              font({ size: 21, weight: 'semibold' }),
              foregroundStyle(textPrimary),
            ]}
          >
            {props.closingHighlight}
          </Text>
          {props.closingSuffix ? (
            <Text modifiers={[foregroundStyle(textMuted)]}>{props.closingSuffix}</Text>
          ) : null}
        </Text>
      </VStack>

      <Spacer />

      <HStack alignment="center" spacing={16}>
        <HStack alignment="center" spacing={5}>
          <Image systemName="flame.fill" size={13} color={flameColor} />
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(footerMuted),
              lineLimit(1),
            ]}
          >
            {streakLabel}
          </Text>
        </HStack>
        <HStack alignment="center" spacing={5}>
          <Image systemName="checkmark.circle.fill" size={13} color={progressColor} />
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(footerMuted),
              lineLimit(1),
            ]}
          >
            {`${props.completionPercent}% today`}
          </Text>
        </HStack>
        <Spacer />
      </HStack>
    </VStack>
  );
};

export default createWidget(
  'DailyBriefingWidget',
  DailyBriefingWidget,
  DEFAULT_DAILY_BRIEFING_PROPS,
);
