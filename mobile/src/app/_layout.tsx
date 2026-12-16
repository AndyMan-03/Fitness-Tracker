import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthScreen } from '@/components/AuthScreen';
import { Celebration } from '@/components/Celebration';
import { AuthProvider, useAuth } from '@/lib/auth';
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

function Gate() {
  const { ready, session, guest } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!session && !guest) return <AuthScreen />;
  const userId = session?.user.id ?? null;
  return (
    <StoreProvider key={userId ?? 'guest'} userId={userId}>
      <App />
    </StoreProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (isWeb && 'serviceWorker' in navigator && !__DEV__) {
      const sw = navigator.serviceWorker;
      // Reload once a newly deployed version takes over, so the home-screen app never stays stale.
      const hadController = Boolean(sw.controller);
      sw.addEventListener('controllerchange', () => { if (hadController) window.location.reload(); });
      sw.register(`${process.env.EXPO_BASE_URL ?? ''}/sw.js`, { updateViaCache: 'none' }).then((reg) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      }).catch(() => {});
    }
  }, []);
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
