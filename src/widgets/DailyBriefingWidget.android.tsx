import {
  Box,
  CircularProgressIndicator,
  Column,
  Image,
  Row,
  Spacer,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { DEFAULT_DAILY_BRIEFING_PROPS, type DailyBriefingWidgetProps } from './types';

const DailyBriefingWidget = (
  props: DailyBriefingWidgetProps,
  environment: WidgetEnvironment,
) => {
  'widget';

  const bg = '#141416';
  const pillBg = '#242428';
  const trackBg = '#2C2C32';
  const textPrimary = '#F5F5F7';
  const textMuted = '#84848A';
  const footerMuted = '#7C7C84';
  const progressColor = '#78E06F';

  const clamp = (value: number, minVal: number, maxVal: number) =>
    Math.max(minVal, Math.min(maxVal, value));

  // Android Glance translates this tree using SizeMode.Exact, and the
  // with-android-widget-size plugin forwards the live dp dimensions via
  // `environment.widgetSize`. Fall back to a standard 4x4 card when absent.
  const androidEnv = environment as WidgetEnvironment & {
    widgetSize?: { width?: number; height?: number };
  };
  const widgetWidth =
    typeof androidEnv?.widgetSize?.width === 'number' && androidEnv.widgetSize.width > 0
      ? androidEnv.widgetSize.width
      : 330;
  const widgetHeight =
    typeof androidEnv?.widgetSize?.height === 'number' && androidEnv.widgetSize.height > 0
      ? androidEnv.widgetSize.height
      : 330;

  const isSmall = widgetWidth < 200;
  const isMedium = !isSmall && widgetHeight < 205;

  const leftLabel =
    props.habitsLeft === 1 ? '1 habit left' : `${props.habitsLeft} habits left`;
  const streakCountLabel = `${props.streakDays}d`;
  const mascotInitial = (props.mascotLabel || props.userName || 'H').slice(0, 1).toUpperCase();
  const completionRatio = clamp(props.completionPercent / 100, 0, 1);
  const heroPrompt = props.heroPrompt || props.greeting;

  const rawClosingPrefix = props.closingPrefix.trim();
  const closingLead = rawClosingPrefix.toLowerCase().startsWith('today.')
    ? rawClosingPrefix.slice(6).trim()
    : rawClosingPrefix;
  const closingMain = `${props.closingHighlight}${props.closingSuffix}`.trim();
  const fallbackTopText = closingLead ? `${closingLead} ${closingMain}`.trim() : closingMain;
  const dynamicTopText = props.inspirationText || fallbackTopText;

  if (isSmall) {
    const pad = Math.round(clamp(Math.min(widgetWidth, widgetHeight) * 0.08, 10, 16));
    const innerH = Math.max(80, widgetHeight - pad * 2);
    const innerW = Math.max(80, widgetWidth - pad * 2);
    const smallWeekdaySize = Math.round(clamp(Math.min(innerH * 0.135, innerW * 0.135), 14, 21));
    const smallHeroSize = Math.round(clamp(Math.min(innerH * 0.17, innerW * 0.17), 16, 26));
    const smallSubSize = Math.round(clamp(Math.min(innerH * 0.09, innerW * 0.09), 10, 14));
    const smallFooterSize = Math.round(clamp(Math.min(innerH * 0.085, innerW * 0.09), 10, 13));
    const smallStreakIconSize = Math.round(clamp(smallFooterSize * 1.15, 11, 15));
    const smallRingSize = smallStreakIconSize;
    const smallMascotSize = Math.round(clamp(smallWeekdaySize * 1.15, 18, 26));
    const smallDotSize = Math.round(clamp(smallWeekdaySize * 0.28, 5, 8));
    const smallHeaderHeight = Math.round(Math.max(smallWeekdaySize * 1.35, smallMascotSize));
    const smallFooterHeight = Math.round(Math.max(smallFooterSize * 1.4, smallRingSize));
    const smallHeaderClear = smallHeaderHeight + 4;
    const smallFooterClear = smallFooterHeight + 4;

    return (
      <Box
        modifiers={[fillMaxSize(), background(bg), cornerRadius(24), paddingAll(pad)]}
      >
        <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
          <Box modifiers={[fillMaxWidth(), height(smallHeaderHeight)]}>
            <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
              <Row verticalAlignment="center">
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: smallWeekdaySize, fontWeight: 'bold' }}
                >
                  {props.weekdayShort}
                </Text>
                <Spacer modifiers={[width(5)]} />
                <Box
                  modifiers={[
                    size(smallDotSize, smallDotSize),
                    background(props.accentColor),
                    cornerRadius(Math.ceil(smallDotSize / 2)),
                  ]}
                />
              </Row>
            </Box>

            <Box contentAlignment="centerEnd" modifiers={[fillMaxSize()]}>
              {props.mascotUri ? (
                <Image
                  source={{ uri: props.mascotUri }}
                  contentScale="fit"
                  contentDescription={props.mascotLabel}
                  modifiers={[
                    size(smallMascotSize, smallMascotSize),
                    cornerRadius(Math.ceil(smallMascotSize / 2)),
                  ]}
                />
              ) : (
                <Box
                  contentAlignment="center"
                  modifiers={[
                    size(smallMascotSize, smallMascotSize),
                    background(pillBg),
                    cornerRadius(Math.ceil(smallMascotSize / 2)),
                  ]}
                >
                  <Text
                    color={props.mascotAccent}
                    style={{ fontSize: Math.round(smallMascotSize * 0.48), fontWeight: 'bold' }}
                  >
                    {mascotInitial}
                  </Text>
                </Box>
              )}
            </Box>
          </Box>
        </Box>

        <Box
          contentAlignment="centerStart"
          modifiers={[fillMaxSize(), padding(0, smallHeaderClear, 0, smallFooterClear)]}
        >
          <Column modifiers={[fillMaxWidth()]}>
            <Text
              color={textPrimary}
              maxLines={1}
              style={{ fontSize: smallHeroSize, fontWeight: 'bold' }}
            >
              {props.habitsLeft === 0 && props.totalHabits > 0
                ? 'All done!'
                : `${props.habitsLeft} left`}
            </Text>
            <Text
              color={textMuted}
              maxLines={1}
              style={{ fontSize: smallSubSize, fontWeight: 'normal' }}
            >
              {`${props.habitsDone}/${props.totalHabits} done`}
            </Text>
          </Column>
        </Box>

        <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
          <Box modifiers={[fillMaxWidth(), height(smallFooterHeight)]}>
            <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
              <Row verticalAlignment="center">
                {props.streakIconUri ? (
                  <Image
                    source={{ uri: props.streakIconUri }}
                    contentScale="fit"
                    contentDescription="Streak"
                    tint={textPrimary}
                    modifiers={[size(smallStreakIconSize, smallStreakIconSize)]}
                  />
                ) : (
                  <Text
                    color={textPrimary}
                    maxLines={1}
                    style={{ fontSize: smallFooterSize, fontWeight: 'bold' }}
                  >
                    {'\u26A1\uFE0E'}
                  </Text>
                )}
                <Spacer modifiers={[width(4)]} />
                <Text
                  color={footerMuted}
                  maxLines={1}
                  style={{ fontSize: smallFooterSize, fontWeight: 'bold' }}
                >
                  {streakCountLabel}
                </Text>
              </Row>
            </Box>

            <Box contentAlignment="centerEnd" modifiers={[fillMaxSize()]}>
              <CircularProgressIndicator
                progress={completionRatio}
                color={progressColor}
                trackColor={trackBg}
                modifiers={[size(smallRingSize, smallRingSize)]}
              />
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  if (isMedium) {
    const padH = Math.round(clamp(widgetWidth * 0.055, 14, 22));
    const padV = Math.round(clamp(widgetHeight * 0.085, 10, 16));
    const innerH = Math.max(84, widgetHeight - padV * 2);
    const innerW = Math.max(180, widgetWidth - padH * 2);

    const medWeekdaySize = Math.round(clamp(Math.min(innerH * 0.165, innerW * 0.08), 16, 23));
    const medTopTextSize = Math.round(clamp(medWeekdaySize * 0.62, 11, 14));
    const medGreetingSize = Math.round(clamp(Math.min(innerH * 0.145, innerW / 14.5), 14, 21));
    const medStatSize = Math.round(clamp(Math.min(innerH * 0.125, innerW / 16.5), 13, 18));
    const medFooterSize = Math.round(clamp(innerH * 0.1, 10, 14));
    const medStreakIconSize = Math.round(clamp(medFooterSize * 1.18, 12, 16));
    const medRingSize = medStreakIconSize;
    const medMascotSize = Math.round(clamp(medGreetingSize * 1.25, 18, 26));
    const medIconSize = Math.round(clamp(medStatSize * 1.2, 15, 22));
    const medDotSize = Math.round(clamp(medWeekdaySize * 0.28, 6, 8));
    const medHeaderLeftReserve = Math.round(medWeekdaySize * 2.45 + medDotSize + 14);
    const medHeaderHeight = Math.round(Math.max(medWeekdaySize * 1.35, medTopTextSize * 2.6));
    const medFooterHeight = Math.round(Math.max(medFooterSize * 1.4, medRingSize));
    const medHeaderClear = medHeaderHeight + 4;
    const medFooterClear = medFooterHeight + 4;

    return (
      <Box
        modifiers={[fillMaxSize(), background(bg), cornerRadius(24), padding(padH, padV, padH, padV)]}
      >
        <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
          <Box modifiers={[fillMaxWidth(), height(medHeaderHeight)]}>
            <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
              <Row verticalAlignment="center">
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: medWeekdaySize, fontWeight: 'bold' }}
                >
                  {props.weekdayShort}
                </Text>
                <Spacer modifiers={[width(6)]} />
                <Box
                  modifiers={[
                    size(medDotSize, medDotSize),
                    background(props.accentColor),
                    cornerRadius(Math.ceil(medDotSize / 2)),
                  ]}
                />
              </Row>
            </Box>

            <Box
              contentAlignment="centerEnd"
              modifiers={[fillMaxSize(), padding(medHeaderLeftReserve, 0, 0, 0)]}
            >
              <Text
                color={textMuted}
                maxLines={2}
                style={{ fontSize: medTopTextSize, fontWeight: 'normal', textAlign: 'end' }}
              >
                {dynamicTopText}
              </Text>
            </Box>
          </Box>
        </Box>

        <Box
          contentAlignment="centerStart"
          modifiers={[fillMaxSize(), padding(0, medHeaderClear, 0, medFooterClear)]}
        >
          <Column modifiers={[fillMaxWidth()]}>
            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text
                color={textMuted}
                maxLines={1}
                style={{ fontSize: medGreetingSize, fontWeight: 'normal' }}
              >
                {heroPrompt}
              </Text>
              <Spacer modifiers={[width(6)]} />
              {props.mascotUri ? (
                <Image
                  source={{ uri: props.mascotUri }}
                  contentScale="fit"
                  contentDescription={props.mascotLabel}
                  modifiers={[
                    size(medMascotSize, medMascotSize),
                    cornerRadius(Math.ceil(medMascotSize / 2)),
                  ]}
                />
              ) : (
                <Box
                  contentAlignment="center"
                  modifiers={[
                    size(medMascotSize, medMascotSize),
                    background(pillBg),
                    cornerRadius(Math.ceil(medMascotSize / 2)),
                  ]}
                >
                  <Text
                    color={props.mascotAccent}
                    style={{ fontSize: Math.round(medMascotSize * 0.5), fontWeight: 'bold' }}
                  >
                    {mascotInitial}
                  </Text>
                </Box>
              )}
              <Spacer modifiers={[width(6)]} />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: medGreetingSize, fontWeight: 'bold' }}
              >
                {`${props.userName}.`}
              </Text>
            </Row>

            <Spacer modifiers={[height(1)]} />

            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text
                color="#D1D1D6"
                maxLines={1}
                style={{ fontSize: medIconSize, fontWeight: 'bold' }}
              >
                ◎
              </Text>
              <Spacer modifiers={[width(5)]} />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: medStatSize, fontWeight: 'bold' }}
              >
                {`${props.habitsLeft} left`}
              </Text>
              <Spacer modifiers={[width(6)]} />
              <Text color={textMuted} style={{ fontSize: medStatSize }}>
                ·
              </Text>
              <Spacer modifiers={[width(6)]} />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: medIconSize, fontWeight: 'bold' }}
              >
                ✓
              </Text>
              <Spacer modifiers={[width(5)]} />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: medStatSize, fontWeight: 'bold' }}
              >
                {`${props.habitsDone} done`}
              </Text>
            </Row>
          </Column>
        </Box>

        <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
          <Box modifiers={[fillMaxWidth(), height(medFooterHeight)]}>
            <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
              <Row verticalAlignment="center">
                {props.streakIconUri ? (
                  <Image
                    source={{ uri: props.streakIconUri }}
                    contentScale="fit"
                    contentDescription="Streak"
                    tint={textPrimary}
                    modifiers={[size(medStreakIconSize, medStreakIconSize)]}
                  />
                ) : (
                  <Text
                    color={textPrimary}
                    maxLines={1}
                    style={{ fontSize: medFooterSize, fontWeight: 'bold' }}
                  >
                    {'\u26A1\uFE0E'}
                  </Text>
                )}
                <Spacer modifiers={[width(5)]} />
                <Text
                  color={footerMuted}
                  maxLines={1}
                  style={{ fontSize: medFooterSize, fontWeight: 'bold' }}
                >
                  {streakCountLabel}
                </Text>
              </Row>
            </Box>

            <Box contentAlignment="centerEnd" modifiers={[fillMaxSize()]}>
              <CircularProgressIndicator
                progress={completionRatio}
                color={progressColor}
                trackColor={trackBg}
                modifiers={[size(medRingSize, medRingSize)]}
              />
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  // Full briefing card (4x3, 4x4, 4x5, 5x4, 5x5, etc.):
  // Top-left compact weekday indicator vertically aligned with top-right dynamic
  // motivation/status text, bold 3-line briefing paragraph centered in the card,
  // bottom-left white flame streak counter aligned with bottom-right progress ring.
  const padH = Math.round(clamp(widgetWidth * 0.06, 14, 24));
  const padV = Math.round(clamp(widgetHeight * 0.055, 12, 24));
  const innerW = Math.max(170, widgetWidth - padH * 2);
  const innerH = Math.max(160, widgetHeight - padV * 2);

  const greetingInline = heroPrompt.length + props.userName.length <= 21;
  const estimatedLines = greetingInline ? 3 : 4;

  const weekdaySize = Math.round(clamp(Math.min(innerH * 0.105, innerW * 0.105), 20, 34));
  const dotSize = Math.round(clamp(weekdaySize * 0.26, 6, 9));
  const topTextSize = Math.round(clamp(weekdaySize * 0.46, 12, 16));
  const footerSize = Math.round(clamp(Math.min(innerH * 0.048, innerW * 0.048), 11, 16));
  const streakIconSize = Math.round(clamp(footerSize * 1.2, 13, 19));
  const ringSize = streakIconSize;

  const headerLeftReserve = Math.round(weekdaySize * 2.45 + dotSize + 14);
  const headerHeight = Math.round(Math.max(weekdaySize * 1.35, topTextSize * 2.75));
  const footerHeight = Math.round(Math.max(footerSize * 1.45, ringSize));
  const headerClear = headerHeight + 6;
  const footerClear = footerHeight + 6;
  const availableBodyH = Math.max(90, innerH - headerClear - footerClear);

  const bodyLineFactor = greetingInline ? 5.2 : 6.4;
  const bodyByHeight = availableBodyH / bodyLineFactor;
  const bodyByWidth = innerW / 12.1;
  const bodySize = Math.round(clamp(Math.min(bodyByHeight, bodyByWidth), 15, 28));

  const mascotSize = Math.round(clamp(bodySize * 1.22, 20, 34));
  const iconSize = Math.round(clamp(bodySize * 1.15, 19, 32));
  const wordGap = Math.round(clamp(bodySize * 0.25, 4, 7));
  const remainingVertical = availableBodyH - estimatedLines * bodySize * 1.36;
  const lineGap = Math.round(clamp(remainingVertical / (estimatedLines * 5), 0, 3));

  return (
    <Box
      modifiers={[fillMaxSize(), background(bg), cornerRadius(26), padding(padH, padV, padH, padV)]}
    >
      {/* Top bar: Day indicator (left) vertically aligned with dynamic text (right) */}
      <Box contentAlignment="topStart" modifiers={[fillMaxSize()]}>
        <Box modifiers={[fillMaxWidth(), height(headerHeight)]}>
          <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
            <Row verticalAlignment="center">
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: weekdaySize, fontWeight: 'bold' }}
              >
                {props.weekdayShort}
              </Text>
              <Spacer modifiers={[width(Math.round(clamp(weekdaySize * 0.22, 5, 8)))]} />
              <Box
                modifiers={[
                  size(dotSize, dotSize),
                  background(props.accentColor),
                  cornerRadius(Math.ceil(dotSize / 2)),
                ]}
              />
            </Row>
          </Box>

          <Box
            contentAlignment="centerEnd"
            modifiers={[fillMaxSize(), padding(headerLeftReserve, 0, 0, 0)]}
          >
            <Text
              color={textMuted}
              maxLines={2}
              style={{ fontSize: topTextSize, fontWeight: 'normal', textAlign: 'end' }}
            >
              {dynamicTopText}
            </Text>
          </Box>
        </Box>
      </Box>

      {/* Middle: Briefing summary centered in the card */}
      <Box
        contentAlignment="centerStart"
        modifiers={[fillMaxSize(), padding(0, headerClear, 0, footerClear)]}
      >
        <Column modifiers={[fillMaxWidth()]}>
          {greetingInline ? (
            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text
                color={textMuted}
                maxLines={1}
                style={{ fontSize: bodySize, fontWeight: 'normal' }}
              >
                {heroPrompt}
              </Text>
              <Spacer modifiers={[width(wordGap)]} />
              {props.mascotUri ? (
                <Image
                  source={{ uri: props.mascotUri }}
                  contentScale="fit"
                  contentDescription={props.mascotLabel}
                  modifiers={[
                    size(mascotSize, mascotSize),
                    cornerRadius(Math.ceil(mascotSize / 2)),
                  ]}
                />
              ) : (
                <Box
                  contentAlignment="center"
                  modifiers={[
                    size(mascotSize, mascotSize),
                    background(pillBg),
                    cornerRadius(Math.ceil(mascotSize / 2)),
                  ]}
                >
                  <Text
                    color={props.mascotAccent}
                    style={{ fontSize: Math.round(mascotSize * 0.5), fontWeight: 'bold' }}
                  >
                    {mascotInitial}
                  </Text>
                </Box>
              )}
              <Spacer modifiers={[width(wordGap)]} />
              <Text
                color={textPrimary}
                maxLines={1}
                style={{ fontSize: bodySize, fontWeight: 'bold' }}
              >
                {`${props.userName}.`}
              </Text>
            </Row>
          ) : (
            <Column modifiers={[fillMaxWidth()]}>
              <Text
                color={textMuted}
                maxLines={1}
                style={{ fontSize: bodySize, fontWeight: 'normal' }}
              >
                {heroPrompt}
              </Text>
              <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                {props.mascotUri ? (
                  <Image
                    source={{ uri: props.mascotUri }}
                    contentScale="fit"
                    contentDescription={props.mascotLabel}
                    modifiers={[
                      size(mascotSize, mascotSize),
                      cornerRadius(Math.ceil(mascotSize / 2)),
                    ]}
                  />
                ) : (
                  <Box
                    contentAlignment="center"
                    modifiers={[
                      size(mascotSize, mascotSize),
                      background(pillBg),
                      cornerRadius(Math.ceil(mascotSize / 2)),
                    ]}
                  >
                    <Text
                      color={props.mascotAccent}
                      style={{ fontSize: Math.round(mascotSize * 0.5), fontWeight: 'bold' }}
                    >
                      {mascotInitial}
                    </Text>
                  </Box>
                )}
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'bold' }}
                >
                  {`${props.userName}.`}
                </Text>
              </Row>
            </Column>
          )}

          {lineGap > 0 ? <Spacer modifiers={[height(lineGap)]} /> : null}

          {props.totalHabits === 0 ? (
            <Column modifiers={[fillMaxWidth()]}>
              <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                <Text
                  color={textMuted}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'normal' }}
                >
                  Tap to
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color="#D1D1D6"
                  maxLines={1}
                  style={{ fontSize: iconSize, fontWeight: 'bold' }}
                >
                  ◎
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'bold' }}
                >
                  add a habit,
                </Text>
              </Row>

              {lineGap > 0 ? <Spacer modifiers={[height(lineGap)]} /> : null}

              <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: iconSize, fontWeight: 'bold' }}
                >
                  ✓
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'bold' }}
                >
                  build your streak
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textMuted}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'normal' }}
                >
                  today.
                </Text>
              </Row>
            </Column>
          ) : (
            <Column modifiers={[fillMaxWidth()]}>
              <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                <Text
                  color={textMuted}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'normal' }}
                >
                  You have
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color="#D1D1D6"
                  maxLines={1}
                  style={{ fontSize: iconSize, fontWeight: 'bold' }}
                >
                  ◎
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'bold' }}
                >
                  {`${leftLabel},`}
                </Text>
              </Row>

              {lineGap > 0 ? <Spacer modifiers={[height(lineGap)]} /> : null}

              <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: iconSize, fontWeight: 'bold' }}
                >
                  ✓
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'bold' }}
                >
                  {`${props.habitsDone} done`}
                </Text>
                <Spacer modifiers={[width(wordGap)]} />
                <Text
                  color={textMuted}
                  maxLines={1}
                  style={{ fontSize: bodySize, fontWeight: 'normal' }}
                >
                  today.
                </Text>
              </Row>
            </Column>
          )}
        </Column>
      </Box>

      {/* Bottom bar: White flame streak counter (left) aligned with progress ring (right) */}
      <Box contentAlignment="bottomStart" modifiers={[fillMaxSize()]}>
        <Box modifiers={[fillMaxWidth(), height(footerHeight)]}>
          <Box contentAlignment="centerStart" modifiers={[fillMaxSize()]}>
            <Row verticalAlignment="center">
              {props.streakIconUri ? (
                <Image
                  source={{ uri: props.streakIconUri }}
                  contentScale="fit"
                  contentDescription="Streak"
                  tint={textPrimary}
                  modifiers={[size(streakIconSize, streakIconSize)]}
                />
              ) : (
                <Text
                  color={textPrimary}
                  maxLines={1}
                  style={{ fontSize: footerSize, fontWeight: 'bold' }}
                >
                  {'\u26A1\uFE0E'}
                </Text>
              )}
              <Spacer modifiers={[width(5)]} />
              <Text
                color={footerMuted}
                maxLines={1}
                style={{ fontSize: footerSize, fontWeight: 'bold' }}
              >
                {streakCountLabel}
              </Text>
            </Row>
          </Box>

          <Box contentAlignment="centerEnd" modifiers={[fillMaxSize()]}>
            <CircularProgressIndicator
              progress={completionRatio}
              color={progressColor}
              trackColor={trackBg}
              modifiers={[size(ringSize, ringSize)]}
            />
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default createWidget(
  'DailyBriefingWidget',
  DailyBriefingWidget,
  DEFAULT_DAILY_BRIEFING_PROPS,
);
