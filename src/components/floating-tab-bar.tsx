import { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import { colors } from '@/theme/colors';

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
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options;

  const activeTintColor = String(focusedOptions?.tabBarActiveTintColor ?? '#ffffff');
  const inactiveTintColor = String(focusedOptions?.tabBarInactiveTintColor ?? colors.muted);
  const activeBackgroundColor = String(focusedOptions?.tabBarActiveBackgroundColor ?? '#3a3a3a');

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

const styles = StyleSheet.create({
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
    backgroundColor: 'rgba(28, 28, 28, 0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    boxShadow: '0 3px 16px rgba(0, 0, 0, 0.48)',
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
