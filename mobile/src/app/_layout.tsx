import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Celebration } from '@/components/Celebration';
import { isWeb } from '@/lib/platform';
import { StoreProvider, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

function App() {
  const { loaded } = useStore();
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="log" options={{ presentation: 'modal' }} />
        <Stack.Screen name="live" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      </Stack>
      <Celebration />
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (isWeb && 'serviceWorker' in navigator && !__DEV__) {
      navigator.serviceWorker.register(`${process.env.EXPO_BASE_URL ?? ''}/sw.js`).catch(() => {});
    }
  }, []);
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <StoreProvider>
        <App />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
