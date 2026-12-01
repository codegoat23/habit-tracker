import { Easing } from 'react-native';
import { Tabs } from 'expo-router';
import type { BottomTabNavigationOptions } from 'expo-router/tabs';
import { Chart } from 'reicon-react-native/icons/Chart';
import { Home } from 'reicon-react-native/icons/Home';
import { Settings } from 'reicon-react-native/icons/Settings';
import { Widget } from 'reicon-react-native/icons/Widget';
import { useReducedMotion } from 'react-native-reanimated';
import { FloatingTabBar } from '@/components/floating-tab-bar';
import { useAppTheme } from '@/theme/theme-provider';

type SceneStyleInterpolator = NonNullable<BottomTabNavigationOptions['sceneStyleInterpolator']>;
type TabTransitionSpec = NonNullable<BottomTabNavigationOptions['transitionSpec']>;

const TAB_SHIFT_DISTANCE = 24;

const TAB_SCENE_STYLE_INTERPOLATOR: SceneStyleInterpolator = ({ current }) => ({
  sceneStyle: {
    opacity: current.progress.interpolate({
      inputRange: [-1, 0, 1],
      outputRange: [0, 1, 0],
    }),
    transform: [
      {
        translateX: current.progress.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [-TAB_SHIFT_DISTANCE, 0, TAB_SHIFT_DISTANCE],
        }),
      },
    ],
  },
});

const TAB_TRANSITION_SPEC: TabTransitionSpec = {
  animation: 'timing',
  config: {
    duration: 220,
    easing: Easing.out(Easing.cubic),
  },
};

export default function TabsLayout() {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveBackgroundColor: palette.tabBarActiveBg,
        tabBarActiveTintColor: palette.tabBarActiveTint,
        tabBarInactiveTintColor: palette.tabBarInactiveTint,
        sceneStyle: { backgroundColor: palette.bg },
        ...(reducedMotion
          ? { animation: 'fade' as const }
          : {
              sceneStyleInterpolator: TAB_SCENE_STYLE_INTERPOLATOR,
              transitionSpec: TAB_TRANSITION_SPEC,
            }),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <Home
              color={String(color)}
              size={size}
              weight={focused ? 'Filled' : 'Outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ color, size, focused }) => (
            <Widget
              color={String(color)}
              size={size}
              weight={focused ? 'Filled' : 'Outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analysis"
        options={{
          title: 'Analysis',
          tabBarIcon: ({ color, size, focused }) => (
            <Chart
              color={String(color)}
              size={size}
              weight={focused ? 'Filled' : 'Outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size, focused }) => (
            <Settings
              color={String(color)}
              size={size}
              weight={focused ? 'Filled' : 'Outline'}
            />
          ),
        }}
      />
    </Tabs>
  );
}
