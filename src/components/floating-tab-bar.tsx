import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { AppThemePalette } from '@/theme/colors';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';

// Matches `styles.content.paddingHorizontal` in `src/app/(tabs)/habits.tsx`
// so the tab bar spans from the left edge of the first habit card to the right edge of the second card.
const HABIT_GRID_HORIZONTAL_INSET = 18;
const TAB_BAR_HEIGHT = 60;
const TAB_BAR_PADDING = 5;
const TAB_BAR_GAP = 4;

const PILL_SPRING_CONFIG = { damping: 20, stiffness: 260, mass: 0.85 } as const;
const PRESS_OUT_SPRING_CONFIG = { damping: 16, stiffness: 320 } as const;
const FOCUS_SETTLE_SPRING_CONFIG = { damping: 14, stiffness: 280 } as const;

type TabBarItemProps = {
  focused: boolean;
  label: string;
  testID?: string;
  showFallbackBackground: boolean;
  activeBackgroundColor: string;
  reducedMotion: boolean;
  onPress: () => void;
  onLongPress: () => void;
  icon: ReactNode;
  itemStyle: ViewStyle;
};

function TabBarItem({
  focused,
  label,
  testID,
  showFallbackBackground,
  activeBackgroundColor,
  reducedMotion,
  onPress,
  onLongPress,
  icon,
  itemStyle,
}: TabBarItemProps) {
  const pressScale = useSharedValue(1);
  const focusScale = useSharedValue(1);
  const wasFocusedRef = useRef(focused);

  useEffect(() => {
    const becameFocused = focused && !wasFocusedRef.current;
    wasFocusedRef.current = focused;
    if (!becameFocused || reducedMotion) return;
    focusScale.value = withSequence(
      withTiming(1.14, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(1, FOCUS_SETTLE_SPRING_CONFIG),
    );
  }, [focused, focusScale, reducedMotion]);

  const handlePressIn = () => {
    if (reducedMotion) return;
    pressScale.value = withTiming(0.88, { duration: 90, easing: Easing.out(Easing.quad) });
  };

  const handlePressOut = () => {
    if (reducedMotion) {
      pressScale.value = 1;
      return;
    }
    pressScale.value = withSpring(1, PRESS_OUT_SPRING_CONFIG);
  };

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value * focusScale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        itemStyle,
        showFallbackBackground && focused && { backgroundColor: activeBackgroundColor },
      ]}
    >
      <Animated.View style={iconAnimatedStyle}>{icon}</Animated.View>
    </Pressable>
  );
}

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options;

  const activeTintColor = String(focusedOptions?.tabBarActiveTintColor ?? palette.tabBarActiveTint);
  const inactiveTintColor = String(focusedOptions?.tabBarInactiveTintColor ?? palette.tabBarInactiveTint);
  const activeBackgroundColor = String(focusedOptions?.tabBarActiveBackgroundColor ?? palette.tabBarActiveBg);

  const visibleRoutes = state.routes.filter((route) => !descriptors[route.key]?.options.hidden);
  const routeCount = visibleRoutes.length;
  const activeIndex = visibleRoutes.findIndex((route) => route.key === focusedRoute?.key);
  const slotWidth =
    trackWidth > 0 && routeCount > 0
      ? (trackWidth - TAB_BAR_GAP * Math.max(0, routeCount - 1)) / routeCount
      : 0;

  const pillX = useSharedValue(0);
  const lastPositionedRef = useRef({ trackWidth: 0, routeCount: 0, initialized: false });

  useEffect(() => {
    if (slotWidth <= 0 || activeIndex < 0) return;
    const targetX = activeIndex * (slotWidth + TAB_BAR_GAP);
    const prev = lastPositionedRef.current;
    const geometryChanged =
      !prev.initialized || prev.trackWidth !== trackWidth || prev.routeCount !== routeCount;
    lastPositionedRef.current = { trackWidth, routeCount, initialized: true };

    if (geometryChanged || reducedMotion) {
      pillX.value = targetX;
    } else {
      pillX.value = withSpring(targetX, PILL_SPRING_CONFIG);
    }
  }, [activeIndex, pillX, reducedMotion, routeCount, slotWidth, trackWidth]);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
  }));

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - nextWidth) < 0.5 ? prev : nextWidth));
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom, 12),
          paddingLeft: insets.left + HABIT_GRID_HORIZONTAL_INSET,
          paddingRight: insets.right + HABIT_GRID_HORIZONTAL_INSET,
        },
      ]}
    >
      <View
        accessibilityRole="tablist"
        onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}
        style={styles.bar}
      >
        <View onLayout={handleTrackLayout} style={styles.track}>
          {slotWidth > 0 && activeIndex >= 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activePill,
                { width: slotWidth, backgroundColor: activeBackgroundColor },
                pillAnimatedStyle,
              ]}
            />
          ) : null}

          {visibleRoutes.map((route) => {
            const descriptor = descriptors[route.key];
            const options = descriptor.options;
            const focused = focusedRoute?.key === route.key;
            const label =
              options.tabBarAccessibilityLabel ??
              (typeof options.title === 'string' ? options.title : route.name);

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                haptics.selection();
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TabBarItem
                key={route.key}
                focused={focused}
                label={label}
                testID={options.tabBarButtonTestID}
                showFallbackBackground={slotWidth === 0}
                activeBackgroundColor={activeBackgroundColor}
                reducedMotion={reducedMotion}
                onPress={onPress}
                onLongPress={onLongPress}
                itemStyle={styles.item}
                icon={options.tabBarIcon?.({
                  focused,
                  color: focused ? activeTintColor : inactiveTintColor,
                  size: 24,
                })}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 0,
      right: 0,
    },
    bar: {
      width: '100%',
      height: TAB_BAR_HEIGHT,
      padding: TAB_BAR_PADDING,
      borderRadius: 999,
      backgroundColor: palette.tabBarBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.tabBarBorder,
      boxShadow: palette.tabBarShadow,
    },
    track: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: TAB_BAR_GAP,
    },
    activePill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      borderRadius: 999,
    },
    item: {
      flex: 1,
      height: '100%',
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  });
}
