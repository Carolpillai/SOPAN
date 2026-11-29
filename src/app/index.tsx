import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SopanText } from '@/components/ui/SopanText';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function SplashScreenRoute() {
  const { isReady, profile, t } = useSopan();

  useEffect(() => {
    if (!isReady || !profile) return;
    const timer = setTimeout(() => {
      if (profile.onboardingCompleted) {
        router.replace('/home');
      } else {
        router.replace('/onboarding');
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [isReady, profile]);

  return (
    <View style={styles.container}>
      <View style={styles.emblem}>
        <Ionicons name="compass-outline" size={56} color="#FFFFFF" />
      </View>
      <SopanText size={32} weight="800" color={SOPAN_COLORS.navy} style={styles.title}>
        {t.appName}
      </SopanText>
      <SopanText size={16} muted style={styles.tagline}>
        {t.tagline}
      </SopanText>
      <ActivityIndicator size="large" color={SOPAN_COLORS.teal} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SOPAN_COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SOPAN_SPACING.xl,
  },
  emblem: {
    width: 104,
    height: 104,
    borderRadius: SOPAN_RADII.xl,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SOPAN_SPACING.lg,
  },
  title: {
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  tagline: {
    textAlign: 'center',
    marginTop: SOPAN_SPACING.xs,
  },
  loader: {
    marginTop: SOPAN_SPACING.xl,
  },
});
