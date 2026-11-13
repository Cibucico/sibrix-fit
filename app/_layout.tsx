import '../src/i18n';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DbProvider } from '../src/db/DbProvider';
import { SyncProvider } from '../src/db/sync/SyncProvider';
import { LanguageSync } from '../src/features/profile/LanguageSync';
import { colors } from '../src/theme/tokens';

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Queries read local SQLite, so they must run offline too.
          queries: { networkMode: 'always', staleTime: Infinity, retry: false },
          mutations: { networkMode: 'always' },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <DbProvider>
          <SyncProvider>
            <LanguageSync />
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerShadowVisible: false,
                headerTitle: '',
                animation: 'slide_from_right',
              }}
            >
              <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
              <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: 'fade' }} />
              <Stack.Screen name="about" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="trainer" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="admin" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="food" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="exercise/[slug]" options={{ headerShown: true }} />
              <Stack.Screen name="lesson/[slug]" options={{ headerShown: true }} />
              <Stack.Screen name="workout/[id]" options={{ gestureEnabled: false }} />
              <Stack.Screen name="workout/summary/[id]" options={{ gestureEnabled: false, animation: 'fade' }} />
            </Stack>
          </SyncProvider>
        </DbProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
