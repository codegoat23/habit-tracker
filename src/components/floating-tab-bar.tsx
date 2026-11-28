import { useContext, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import type { AppThemePalette } from '@/theme/colors';
import { useAppTheme } from '@/theme/theme-provider';

// Matches `styles.content.paddingHorizontal` in `src/app/(tabs)/habits.tsx`
// so the tab bar spans from the left edge of the first habit card to the right edge of the second card.
const HABIT_GRID_HORIZONTAL_INSET = 18;
const TAB_BAR_HEIGHT = 60;
const TAB_BAR_PADDING = 5;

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
  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options;

  const activeTintColor = String(focusedOptions?.tabBarActiveTintColor ?? palette.tabBarActiveTint);
  const inactiveTintColor = String(focusedOptions?.tabBarInactiveTintColor ?? palette.tabBarInactiveTint);
  const activeBackgroundColor = String(focusedOptions?.tabBarActiveBackgroundColor ?? palette.tabBarActiveBg);

  const visibleRoutes = state.routes.filter((route) => !descriptors[route.key]?.options.hidden);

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
        {visibleRoutes.map((route) => {
          const descriptor = descriptors[route.key];
          const options = descriptor.options;
          const focused = state.routes[state.index]?.key === route.key;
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
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={[
                styles.item,
                focused && { backgroundColor: activeBackgroundColor },
              ]}
            >
              {options.tabBarIcon?.({
                focused,
                color: focused ? activeTintColor : inactiveTintColor,
                size: 24,
              })}
            </Pressable>
          );
        })}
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
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: palette.tabBarBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.tabBarBorder,
      boxShadow: palette.tabBarShadow,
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
