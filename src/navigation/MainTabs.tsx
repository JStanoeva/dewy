import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useReminderSync } from '@/features/reminders/hooks/useReminderSync';
import { useReminderTaps } from '@/features/reminders/hooks/useReminderTaps';
import { TodayScreen } from '@/features/today/screens/TodayScreen';
import { useMessages } from '@/i18n/useMessages';
import { DewyTabBar } from '@/navigation/DewyTabBar';
import { MeStack } from '@/navigation/MeStack';
import { RoutinesStack } from '@/navigation/RoutinesStack';
import { ShelfStack } from '@/navigation/ShelfStack';
import { BottleIcon, ListIcon, MoonIcon, PersonIcon, SunIcon } from '@/navigation/TabIcons';
import type { MainTabParamList } from '@/navigation/types';
import { useDewyTheme } from '@/theme/ThemeProvider';

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabs() {
  // The icon tells the time of day, whatever the Appearance pick.
  const { clockPeriod } = useDewyTheme();
  const { tabs } = useMessages();
  // Mounted only for a signed-in, onboarded account, as the nudges are.
  useReminderSync();
  useReminderTaps();

  return (
    <Tab.Navigator
      tabBar={(props) => <DewyTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen
        name="TodayTab"
        component={TodayScreen}
        options={{
          title: tabs.today,
          tabBarIcon: ({ color }) =>
            clockPeriod === 'morning' ? <SunIcon color={color} /> : <MoonIcon color={color} />,
        }}
      />
      <Tab.Screen
        name="ShelfTab"
        component={ShelfStack}
        options={{ title: tabs.shelf, tabBarIcon: ({ color }) => <BottleIcon color={color} /> }}
      />
      <Tab.Screen
        name="RoutinesTab"
        component={RoutinesStack}
        options={{ title: tabs.routines, tabBarIcon: ({ color }) => <ListIcon color={color} /> }}
      />
      <Tab.Screen
        name="MeTab"
        component={MeStack}
        options={{ title: tabs.me, tabBarIcon: ({ color }) => <PersonIcon color={color} /> }}
      />
    </Tab.Navigator>
  );
}
