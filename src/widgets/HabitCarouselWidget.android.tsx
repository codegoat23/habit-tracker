import {
  Box,
  Button,
  Column,
  Image,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxHeight,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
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
  const trackBg = '#2C2C32';

  const androidEnv = environment as WidgetEnvironment & {
    widgetSize?: { width?: number; height?: number };
  };
  const widgetWidth = androidEnv?.widgetSize?.width ?? 300;
  const widgetHeight = androidEnv?.widgetSize?.height ?? 140;
  const isSmall = widgetWidth < 200;
  const isLarge = !isSmall && widgetHeight >= 220;

  const total = props.habits ? props.habits.length : 0;
  const mascotInitial = (props.mascotLabel || 'H').slice(0, 1).toUpperCase();

  if (total === 0) {
    return (
      <Row
        horizontalArrangement="spaceBetween"
        verticalAlignment="center"
        modifiers={[fillMaxSize(), background('#141416'), cornerRadius(24), padding(18, 16, 18, 16)]}
      >
        <Column verticalArrangement={{ spacedBy: 4 }} modifiers={[width(170)]}>
          <Text
            color={textPrimary}
            maxLines={1}
            style={{ fontSize: 16, fontWeight: 'bold' }}
          >
            No habits yet
          </Text>
          <Text
            color={textMuted}
            maxLines={2}
            style={{ fontSize: 12, fontWeight: '500' }}
          >
            Tap to add your first habit and track progress here.
          </Text>
        </Column>

        {props.mascotUri ? (
          <Image
            source={{ uri: props.mascotUri }}
            contentScale="fit"
            contentDescription={props.mascotLabel}
            modifiers={[size(74, 74)]}
          />
        ) : (
          <Box
            contentAlignment="center"
            modifiers={[size(60, 60), background(controlBg), cornerRadius(30)]}
          >
            <Text color={props.mascotAccent} style={{ fontSize: 24, fontWeight: 'bold' }}>
              {mascotInitial}
            </Text>
          </Box>
        )}
      </Row>
    );
  }

  const currentIndex = ((props.activeIndex % total) + total) % total;
  const habit = props.habits[currentIndex];
  const prevIndex = (currentIndex - 1 + total) % total;
  const nextIndex = (currentIndex + 1) % total;
  const hasMultiple = total > 1;

  if (isSmall) {
    return (
      <Column
        verticalArrangement="spaceBetween"
        modifiers={[
          fillMaxSize(),
          background(habit.cardBgHex),
          cornerRadius(24),
          paddingAll(14),
        ]}
      >
        <Row
          horizontalArrangement="spaceBetween"
          verticalAlignment="center"
          modifiers={[fillMaxWidth()]}
        >
          <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 6 }}>
            <Box
              modifiers={[
                size(8, 8),
                background(habit.color),
                cornerRadius(4),
              ]}
            />
            <Text
              color={textPrimary}
              maxLines={1}
              style={{ fontSize: 13, fontWeight: '600' }}
            >
              {habit.title}
            </Text>
          </Row>

          {props.mascotUri ? (
            <Image
              source={{ uri: props.mascotUri }}
              contentScale="fit"
              contentDescription={props.mascotLabel}
              modifiers={[size(24, 24)]}
            />
          ) : (
            <Box
              contentAlignment="center"
              modifiers={[size(24, 24), background(habit.haloBgHex), cornerRadius(12)]}
            >
              <Text color={habit.color} style={{ fontSize: 11, fontWeight: 'bold' }}>
                {mascotInitial}
              </Text>
            </Box>
          )}
        </Row>

        <Column verticalArrangement={{ spacedBy: 2 }} modifiers={[fillMaxWidth()]}>
          <Text
            color={habit.color}
            maxLines={1}
            style={{ fontSize: 32, fontWeight: '800' }}
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text
            color={textMuted}
            maxLines={1}
            style={{ fontSize: 11, fontWeight: '500' }}
          >
            {habit.periodPhrase}
          </Text>
        </Column>

        <LinearProgressIndicator
          progress={habit.ratio}
          color={habit.color}
          trackColor={trackBg}
          modifiers={[fillMaxWidth(), height(6), cornerRadius(3)]}
        />

        {hasMultiple ? (
          <Row
            horizontalArrangement="spaceBetween"
            verticalAlignment="center"
            modifiers={[fillMaxWidth()]}
          >
            <Button
              onClick={() => ({ activeIndex: prevIndex })}
              modifiers={[size(28, 24), background(controlBg), cornerRadius(12)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 14, fontWeight: 'bold' }}>
                  ‹
                </Text>
              </Box>
            </Button>
            <Text color={textMuted} style={{ fontSize: 11, fontWeight: '600' }}>
              {`${currentIndex + 1}/${total}`}
            </Text>
            <Button
              onClick={() => ({ activeIndex: nextIndex })}
              modifiers={[size(28, 24), background(controlBg), cornerRadius(12)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 14, fontWeight: 'bold' }}>
                  ›
                </Text>
              </Box>
            </Button>
          </Row>
        ) : null}
      </Column>
    );
  }

  if (isLarge) {
    const overviewHabits = props.habits.slice(0, 4);
    const remaining = Math.max(0, habit.target - habit.done);
    const statusText = habit.isPeriodComplete
      ? 'Goal complete — awesome consistency!'
      : remaining === 1
        ? `1 more to hit your goal ${habit.periodPhrase}.`
        : `${remaining} more to hit your goal ${habit.periodPhrase}.`;

    return (
      <Column
        verticalArrangement="spaceBetween"
        modifiers={[
          fillMaxSize(),
          background(habit.cardBgHex),
          cornerRadius(26),
          padding(20, 18, 20, 18),
        ]}
      >
        <Row
          horizontalArrangement="spaceBetween"
          verticalAlignment="center"
          modifiers={[fillMaxWidth()]}
        >
          <Column verticalArrangement={{ spacedBy: 6 }} modifiers={[width(168)]}>
            <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 7 }}>
              <Box
                modifiers={[
                  size(10, 10),
                  background(habit.color),
                  cornerRadius(5),
                ]}
              />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: 15, fontWeight: '600' }}
              >
                {habit.title}
              </Text>
            </Row>

            <Column verticalArrangement={{ spacedBy: 2 }}>
              <Text
                color={habit.color}
                maxLines={1}
                style={{ fontSize: 46, fontWeight: '800' }}
              >
                {`${habit.done}/${habit.target}`}
              </Text>
              <Text
                color={textMuted}
                maxLines={1}
                style={{ fontSize: 12, fontWeight: '500' }}
              >
                {habit.periodPhrase}
              </Text>
            </Column>

            <LinearProgressIndicator
              progress={habit.ratio}
              color={habit.color}
              trackColor={trackBg}
              modifiers={[fillMaxWidth(), height(6), cornerRadius(3)]}
            />
          </Column>

          <Box
            contentAlignment="center"
            modifiers={[size(106, 106), background(habit.haloBgHex), cornerRadius(53)]}
          >
            {props.mascotUri ? (
              <Image
                source={{ uri: props.mascotUri }}
                contentScale="fit"
                contentDescription={props.mascotLabel}
                modifiers={[size(92, 92)]}
              />
            ) : (
              <Text color={habit.color} style={{ fontSize: 34, fontWeight: 'bold' }}>
                {mascotInitial}
              </Text>
            )}
          </Box>
        </Row>

        <Text
          color={textMuted}
          maxLines={2}
          style={{ fontSize: 13, fontWeight: '500' }}
        >
          {habit.description ? habit.description : statusText}
        </Text>

        {hasMultiple ? (
          <Row
            verticalAlignment="center"
            horizontalArrangement={{ spacedBy: 10 }}
            modifiers={[fillMaxWidth()]}
          >
            <Button
              onClick={() => ({ activeIndex: prevIndex })}
              modifiers={[size(34, 28), background(controlBg), cornerRadius(14)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 15, fontWeight: 'bold' }}>
                  ‹
                </Text>
              </Box>
            </Button>
            <Text color={textPrimary} style={{ fontSize: 13, fontWeight: '600' }}>
              {`${currentIndex + 1} / ${total}`}
            </Text>
            <Button
              onClick={() => ({ activeIndex: nextIndex })}
              modifiers={[size(34, 28), background(controlBg), cornerRadius(14)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 15, fontWeight: 'bold' }}>
                  ›
                </Text>
              </Box>
            </Button>
          </Row>
        ) : null}

        <Column verticalArrangement={{ spacedBy: 6 }} modifiers={[fillMaxWidth()]}>
          <Text color={textMuted} style={{ fontSize: 11, fontWeight: '600' }}>
            ALL HABITS
          </Text>
          {overviewHabits.map((item, idx) => (
            <Row
              key={item.id}
              horizontalArrangement="spaceBetween"
              verticalAlignment="center"
              modifiers={[
                fillMaxWidth(),
                background(idx === currentIndex ? controlBg : pillBg),
                cornerRadius(10),
                padding(10, 6, 10, 6),
              ]}
            >
              <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
                <Box
                  modifiers={[
                    size(7, 7),
                    background(item.color),
                    cornerRadius(4),
                  ]}
                />
                <Text
                  color={idx === currentIndex ? textPrimary : textMuted}
                  maxLines={1}
                  style={{ fontSize: 12, fontWeight: idx === currentIndex ? '600' : '500' }}
                >
                  {item.title}
                </Text>
              </Row>
              <Text
                color={item.color}
                maxLines={1}
                style={{ fontSize: 12, fontWeight: '600' }}
              >
                {`${item.done}/${item.target}`}
              </Text>
            </Row>
          ))}
        </Column>
      </Column>
    );
  }

  // Primary 4x2 Medium layout: Left habit title + big indicator + controls, Right mascot
  return (
    <Row
      horizontalArrangement="spaceBetween"
      verticalAlignment="center"
      modifiers={[
        fillMaxSize(),
        background(habit.cardBgHex),
        cornerRadius(24),
        padding(18, 14, 16, 14),
      ]}
    >
      <Column
        verticalArrangement="spaceBetween"
        modifiers={[fillMaxHeight(), width(176)]}
      >
        <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 7 }}>
          <Box
            modifiers={[
              size(10, 10),
              background(habit.color),
              cornerRadius(5),
            ]}
          />
          <Text
            color={textPrimary}
            maxLines={1}
            style={{ fontSize: 14, fontWeight: '600' }}
          >
            {habit.title}
          </Text>
        </Row>

        <Column verticalArrangement={{ spacedBy: 1 }}>
          <Text
            color={habit.color}
            maxLines={1}
            style={{ fontSize: 38, fontWeight: '800' }}
          >
            {`${habit.done}/${habit.target}`}
          </Text>
          <Text
            color={textMuted}
            maxLines={1}
            style={{ fontSize: 11, fontWeight: '500' }}
          >
            {habit.periodPhrase}
          </Text>
        </Column>

        <LinearProgressIndicator
          progress={habit.ratio}
          color={habit.color}
          trackColor={trackBg}
          modifiers={[fillMaxWidth(), height(6), cornerRadius(3)]}
        />

        {hasMultiple ? (
          <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
            <Button
              onClick={() => ({ activeIndex: prevIndex })}
              modifiers={[size(28, 22), background(controlBg), cornerRadius(11)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 14, fontWeight: 'bold' }}>
                  ‹
                </Text>
              </Box>
            </Button>
            <Text color={textMuted} style={{ fontSize: 11, fontWeight: '600' }}>
              {`${currentIndex + 1} / ${total}`}
            </Text>
            <Button
              onClick={() => ({ activeIndex: nextIndex })}
              modifiers={[size(28, 22), background(controlBg), cornerRadius(11)]}
            >
              <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
                <Text color={textPrimary} style={{ fontSize: 14, fontWeight: 'bold' }}>
                  ›
                </Text>
              </Box>
            </Button>
          </Row>
        ) : (
          <Spacer modifiers={[height(2)]} />
        )}
      </Column>

      <Box
        contentAlignment="center"
        modifiers={[size(98, 98), background(habit.haloBgHex), cornerRadius(49)]}
      >
        {props.mascotUri ? (
          <Image
            source={{ uri: props.mascotUri }}
            contentScale="fit"
            contentDescription={props.mascotLabel}
            modifiers={[size(86, 86)]}
          />
        ) : (
          <Text color={habit.color} style={{ fontSize: 32, fontWeight: 'bold' }}>
            {mascotInitial}
          </Text>
        )}
      </Box>
    </Row>
  );
};

export default createWidget(
  'HabitCarouselWidget',
  HabitCarouselWidget,
  DEFAULT_HABIT_CAROUSEL_PROPS,
);
