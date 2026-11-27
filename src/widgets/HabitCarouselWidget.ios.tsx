import {
  Button,
  Circle,
  HStack,
  Image,
  ProgressView,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  buttonStyle,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  resizable,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import {
  DEFAULT_HABIT_CAROUSEL_PROPS,
  type HabitCarouselWidgetProps,
} from './types';

const HabitCarouselWidget = (
  props: HabitCarouselWidgetProps,
  environment: WidgetEnvironment,
) => {
  'widget';

  const textPrimary = '#F5F5F7';
  const textMuted = '#A8A8B0';
  const controlBg = '#24242A';
  const pillBg = '#1C1C21';
  const family = environment.widgetFamily ?? 'systemMedium';
  const total = props.habits ? props.habits.length : 0;

  if (total === 0) {
    return (
      <HStack
        alignment="center"
        spacing={12}
        modifiers={[
          padding({ horizontal: 18, vertical: 16 }),
          containerBackground('#141416', 'widget'),
          widgetURL('habittracker:///habit/new'),
        ]}
      >
        <VStack alignment="leading" spacing={6}>
          <Text
            modifiers={[
              font({ size: 17, weight: 'bold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            No habits yet
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(2),
            ]}
          >
            Tap to add your first habit and track progress here.
          </Text>
        </VStack>
        <Spacer />
        {props.mascotUri ? (
          <Image
            uiImage={props.mascotUri}
            modifiers={[
              resizable(),
              aspectRatio({ contentMode: 'fit' }),
              frame({ width: 76, height: 76 }),
            ]}
          />
        ) : (
          <ZStack
            modifiers={[
              frame({ width: 64, height: 64 }),
              background(controlBg),
              clipShape('circle'),
            ]}
          >
            <Image systemName="sparkles" size={24} color={props.mascotAccent} />
          </ZStack>
        )}
      </HStack>
    );
  }

  const currentIndex = ((props.activeIndex % total) + total) % total;
  const habit = props.habits[currentIndex];
  const prevIndex = (currentIndex - 1 + total) % total;
  const nextIndex = (currentIndex + 1) % total;
  const hasMultiple = total > 1;
  const deepLink = `habittracker:///habit/${habit.id}`;

  const cardBackground = containerBackground(
    {
      type: 'linearGradient',
      colors: [habit.cardGradientStartHex, habit.cardGradientEndHex],
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 1, y: 1 },
    },
    'widget',
  );

  if (family === 'systemSmall') {
    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ all: 14 }), cardBackground, widgetURL(deepLink)]}
      >
        <HStack alignment="center" spacing={6}>
          <Circle
            modifiers={[
              foregroundStyle(habit.color),
              frame({ width: 9, height: 9 }),
            ]}
          />
          <Text
            modifiers={[
              font({ size: 13, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            {habit.title}
          </Text>
          <Spacer />
          {props.mascotUri ? (
            <Image
              uiImage={props.mascotUri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: 'fit' }),
                frame({ width: 26, height: 26 }),
              ]}
            />
          ) : (
            <ZStack
              modifiers={[
                frame({ width: 24, height: 24 }),
                background(habit.haloBgHex),
                clipShape('circle'),
              ]}
            >
              <Image systemName="sparkles" size={11} color={habit.color} />
            </ZStack>
          )}
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 34, weight: 'heavy', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle(habit.color),
              lineLimit(1),
              minimumScaleFactor(0.65),
            ]}
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text
            modifiers={[
              font({ size: 11, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            {habit.periodPhrase}
          </Text>
        </VStack>

        <ProgressView
          value={habit.ratio}
          modifiers={[tint(habit.color)]}
        />

        {hasMultiple ? (
          <HStack alignment="center" spacing={6}>
            <Button
              target="prev"
              onPress={() => ({ activeIndex: prevIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 24, height: 22 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.left" size={10} color={textPrimary} />
              </ZStack>
            </Button>
            <Spacer />
            <Text
              modifiers={[
                font({ size: 11, weight: 'semibold' }),
                monospacedDigit(),
                foregroundStyle(textMuted),
              ]}
            >
              {`${currentIndex + 1}/${total}`}
            </Text>
            <Spacer />
            <Button
              target="next"
              onPress={() => ({ activeIndex: nextIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 24, height: 22 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.right" size={10} color={textPrimary} />
              </ZStack>
            </Button>
          </HStack>
        ) : null}
      </VStack>
    );
  }

  if (family === 'systemLarge') {
    const overviewHabits = props.habits.slice(0, 4);
    const remaining = Math.max(0, habit.target - habit.done);
    const statusText = habit.isPeriodComplete
      ? 'Goal complete — awesome consistency!'
      : remaining === 1
        ? `1 more to hit your goal ${habit.periodPhrase}.`
        : `${remaining} more to hit your goal ${habit.periodPhrase}.`;

    return (
      <VStack
        alignment="leading"
        spacing={12}
        modifiers={[
          padding({ horizontal: 20, vertical: 18 }),
          cardBackground,
          widgetURL(deepLink),
        ]}
      >
        <HStack alignment="center" spacing={12}>
          <VStack alignment="leading" spacing={6}>
            <HStack alignment="center" spacing={7}>
              <Circle
                modifiers={[
                  foregroundStyle(habit.color),
                  frame({ width: 11, height: 11 }),
                ]}
              />
              <Text
                modifiers={[
                  font({ size: 16, weight: 'semibold' }),
                  foregroundStyle(textPrimary),
                  lineLimit(1),
                ]}
              >
                {habit.title}
              </Text>
            </HStack>

            <VStack alignment="leading" spacing={2}>
              <Text
                modifiers={[
                  font({ size: 52, weight: 'heavy', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle(habit.color),
                  lineLimit(1),
                  minimumScaleFactor(0.65),
                ]}
              >
                {`${habit.done}/${habit.target}`}
              </Text>
              <Text
                modifiers={[
                  font({ size: 13, weight: 'medium' }),
                  foregroundStyle(textMuted),
                  lineLimit(1),
                ]}
              >
                {habit.periodPhrase}
              </Text>
            </VStack>

            <ProgressView
              value={habit.ratio}
              modifiers={[tint(habit.color)]}
            />
          </VStack>

          <Spacer />

          <ZStack
            modifiers={[
              frame({ width: 116, height: 116 }),
              background(habit.haloBgHex),
              clipShape('circle'),
            ]}
          >
            {props.mascotUri ? (
              <Image
                uiImage={props.mascotUri}
                modifiers={[
                  resizable(),
                  aspectRatio({ contentMode: 'fit' }),
                  frame({ width: 102, height: 102 }),
                ]}
              />
            ) : (
              <Image systemName="sparkles" size={34} color={habit.color} />
            )}
          </ZStack>
        </HStack>

        <Text
          modifiers={[
            font({ size: 14, weight: 'medium' }),
            foregroundStyle(textMuted),
            lineLimit(2),
          ]}
        >
          {habit.description ? habit.description : statusText}
        </Text>

        {hasMultiple ? (
          <HStack alignment="center" spacing={10}>
            <Button
              target="prev"
              onPress={() => ({ activeIndex: prevIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 32, height: 28 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.left" size={12} color={textPrimary} />
              </ZStack>
            </Button>
            <Text
              modifiers={[
                font({ size: 13, weight: 'semibold' }),
                monospacedDigit(),
                foregroundStyle(textPrimary),
              ]}
            >
              {`${currentIndex + 1} / ${total}`}
            </Text>
            <Button
              target="next"
              onPress={() => ({ activeIndex: nextIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 32, height: 28 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.right" size={12} color={textPrimary} />
              </ZStack>
            </Button>
            <Spacer />
            {habit.isPeriodComplete ? (
              <HStack alignment="center" spacing={4}>
                <Image systemName="checkmark.circle.fill" size={14} color={habit.color} />
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'semibold' }),
                    foregroundStyle(habit.color),
                  ]}
                >
                  Done
                </Text>
              </HStack>
            ) : null}
          </HStack>
        ) : null}

        <Spacer />

        <VStack alignment="leading" spacing={6}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle(textMuted),
            ]}
          >
            ALL HABITS
          </Text>
          {overviewHabits.map((item, idx) => (
            <HStack
              key={item.id}
              alignment="center"
              spacing={8}
              modifiers={[
                padding({ horizontal: 10, vertical: 6 }),
                background(idx === currentIndex ? controlBg : pillBg),
                clipShape('roundedRectangle', 10),
              ]}
            >
              <Circle
                modifiers={[
                  foregroundStyle(item.color),
                  frame({ width: 7, height: 7 }),
                ]}
              />
              <Text
                modifiers={[
                  font({ size: 13, weight: idx === currentIndex ? 'semibold' : 'medium' }),
                  foregroundStyle(idx === currentIndex ? textPrimary : textMuted),
                  lineLimit(1),
                ]}
              >
                {item.title}
              </Text>
              <Spacer />
              <Text
                modifiers={[
                  font({ size: 12, weight: 'semibold' }),
                  monospacedDigit(),
                  foregroundStyle(item.color),
                ]}
              >
                {`${item.done}/${item.target}`}
              </Text>
            </HStack>
          ))}
        </VStack>
      </VStack>
    );
  }

  // Primary systemMedium layout: Left habit title + big indicator + controls, Right mascot
  return (
    <HStack
      alignment="center"
      spacing={12}
      modifiers={[
        padding({ horizontal: 18, vertical: 14 }),
        cardBackground,
        widgetURL(deepLink),
      ]}
    >
      <VStack alignment="leading" spacing={5}>
        <HStack alignment="center" spacing={7}>
          <Circle
            modifiers={[
              foregroundStyle(habit.color),
              frame({ width: 10, height: 10 }),
            ]}
          />
          <Text
            modifiers={[
              font({ size: 14, weight: 'semibold' }),
              foregroundStyle(textPrimary),
              lineLimit(1),
            ]}
          >
            {habit.title}
          </Text>
          {habit.isPeriodComplete ? (
            <Image systemName="checkmark.circle.fill" size={13} color={habit.color} />
          ) : null}
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={1}>
          <Text
            modifiers={[
              font({ size: 42, weight: 'heavy', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle(habit.color),
              lineLimit(1),
              minimumScaleFactor(0.65),
            ]}
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium' }),
              foregroundStyle(textMuted),
              lineLimit(1),
            ]}
          >
            {habit.periodPhrase}
          </Text>
        </VStack>

        <ProgressView
          value={habit.ratio}
          modifiers={[tint(habit.color)]}
        />

        {hasMultiple ? (
          <HStack alignment="center" spacing={8}>
            <Button
              target="prev"
              onPress={() => ({ activeIndex: prevIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 26, height: 22 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.left" size={10} color={textPrimary} />
              </ZStack>
            </Button>
            <Text
              modifiers={[
                font({ size: 11, weight: 'semibold' }),
                monospacedDigit(),
                foregroundStyle(textMuted),
              ]}
            >
              {`${currentIndex + 1} / ${total}`}
            </Text>
            <Button
              target="next"
              onPress={() => ({ activeIndex: nextIndex })}
              modifiers={[buttonStyle('plain')]}
            >
              <ZStack
                modifiers={[
                  frame({ width: 26, height: 22 }),
                  background(controlBg),
                  clipShape('capsule'),
                ]}
              >
                <Image systemName="chevron.right" size={10} color={textPrimary} />
              </ZStack>
            </Button>
          </HStack>
        ) : null}
      </VStack>

      <Spacer />

      <ZStack
        modifiers={[
          frame({ width: 104, height: 104 }),
          background(habit.haloBgHex),
          clipShape('circle'),
        ]}
      >
        {props.mascotUri ? (
          <Image
            uiImage={props.mascotUri}
            modifiers={[
              resizable(),
              aspectRatio({ contentMode: 'fit' }),
              frame({ width: 92, height: 92 }),
            ]}
          />
        ) : (
          <Image systemName="sparkles" size={30} color={habit.color} />
        )}
      </ZStack>
    </HStack>
  );
};

export default createWidget(
  'HabitCarouselWidget',
  HabitCarouselWidget,
  DEFAULT_HABIT_CAROUSEL_PROPS,
);
