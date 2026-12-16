import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme';
import type { IconName } from '@/components/ui';

const icon = (name: IconName) => function TabIcon({ color }: { color: ColorValue }) {
  return <Ionicons name={name} size={24} color={color as string} />;
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.lime,
        tabBarInactiveTintColor: colors.dim,
        tabBarStyle: { backgroundColor: 'rgba(18,18,20,0.94)', borderTopColor: '#2a2a2c', height: 60 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 4 },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, fontWeight: '600', flexShrink: 0 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: icon('library') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('time') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('trending-up') }} />
      <Tabs.Screen name="records" options={{ title: 'Records', tabBarIcon: icon('trophy') }} />
    </Tabs>
  );
}
