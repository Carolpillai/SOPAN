import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SopanProvider } from '@/context/SopanContext';
import { SOPAN_COLORS } from '@/theme/tokens';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SopanProvider>
        <StatusBar style="dark" backgroundColor={SOPAN_COLORS.background} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: SOPAN_COLORS.background },
            animation: 'fade',
          }}
        />
      </SopanProvider>
    </SafeAreaProvider>
  );
}
