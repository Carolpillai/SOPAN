import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { interpolate } from '@/i18n';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const { profile, t, setPreferredMode } = useSopan();
  const displayName = profile?.preferredName || t.home.greetingDefaultName;
  const greetingText = interpolate(t.home.greeting, { name: displayName });
  const mode = profile?.preferredMode ?? 'learn';

  const actions = [
    {
      id: 'help_do',
      title: t.home.actionHelpDo,
      desc: t.home.actionHelpDoDesc,
      icon: 'chatbubble-ellipses-outline' as const,
      route: '/assistant' as const,
      accent: SOPAN_COLORS.teal,
    },
    {
      id: 'teach_phone',
      title: t.home.actionTeachPhone,
      desc: t.home.actionTeachPhoneDesc,
      icon: 'school-outline' as const,
      route: '/tasks' as const,
      accent: '#2B5B84',
    },
    {
      id: 'understand_screen',
      title: t.home.actionUnderstandScreen,
      desc: t.home.actionUnderstandScreenDesc,
      icon: 'phone-portrait-outline' as const,
      route: '/screen-understanding' as const,
      accent: '#5A4E8C',
    },
    {
      id: 'stay_safe',
      title: t.home.actionStaySafe,
      desc: t.home.actionStaySafeDesc,
      icon: 'shield-checkmark-outline' as const,
      route: '/safety-centre' as const,
      accent: SOPAN_COLORS.safe,
    },
    {
      id: 'progress',
      title: t.home.actionProgress,
      desc: t.home.actionProgressDesc,
      icon: 'ribbon-outline' as const,
      route: '/learning-progress' as const,
      accent: '#9A5B13',
    },
  ];

  return (
    <SopanScreenContainer
      title={t.appName}
      showBack={false}
      speakText={`${greetingText}. ${t.home.subtitle}`}
    >
      <View style={styles.greetingBox}>
        <SopanText size={26} weight="800">
          {greetingText}
        </SopanText>
        <SopanText size={16} muted>
          {t.home.subtitle}
        </SopanText>
      </View>

      {/* Prominent Microphone CTA */}
      <Pressable
        onPress={() => router.push({ pathname: '/assistant', params: { autovoice: '1' } })}
        accessibilityRole="button"
        accessibilityLabel={t.home.micPrompt}
        style={({ pressed }) => [styles.micHero, pressed && { opacity: 0.9 }]}
      >
        <View style={styles.micCircle}>
          <Ionicons name="mic" size={32} color={SOPAN_COLORS.tealDark} />
        </View>
        <View style={styles.micTextBox}>
          <SopanText size={20} weight="800" color="#FFFFFF">
            {t.home.micPrompt}
          </SopanText>
          <SopanText size={14} color="#E6F4F3">
            {t.assistant.subtitle}
          </SopanText>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
      </Pressable>

      {/* Learn Mode / Help Mode Switcher */}
      <SopanCard tone="tinted" style={styles.modeBanner}>
        <View style={styles.modeRow}>
          <Ionicons
            name={mode === 'learn' ? 'book-outline' : 'flash-outline'}
            size={22}
            color={SOPAN_COLORS.tealDark}
          />
          <SopanText size={15} weight="700" style={styles.modeText}>
            {mode === 'learn' ? t.home.modeBannerLearn : t.home.modeBannerHelp}
          </SopanText>
          <Pressable
            onPress={() => void setPreferredMode(mode === 'learn' ? 'help' : 'learn')}
            accessibilityRole="button"
            style={styles.switchPill}
          >
            <SopanText size={14} weight="700" color="#FFFFFF">
              {t.home.switchMode}
            </SopanText>
          </Pressable>
        </View>
      </SopanCard>

      {/* 5 Prominent Home Actions */}
      <View style={styles.actionsList}>
        {actions.map((action) => (
          <Pressable
            key={action.id}
            onPress={() => router.push(action.route)}
            accessibilityRole="button"
            accessibilityLabel={action.title}
            style={({ pressed }) => [styles.actionCard, pressed && styles.actionPressed]}
          >
            <View style={[styles.iconBadge, { backgroundColor: action.accent }]}>
              <Ionicons name={action.icon} size={26} color="#FFFFFF" />
            </View>
            <View style={styles.actionText}>
              <SopanText size={18} weight="800">
                {action.title}
              </SopanText>
              <SopanText size={14} muted>
                {action.desc}
              </SopanText>
            </View>
            <Ionicons name="chevron-forward" size={22} color={SOPAN_COLORS.textMuted} />
          </Pressable>
        ))}
      </View>

      {/* Bottom Utility Links */}
      <View style={styles.utilityRow}>
        <Pressable
          onPress={() => router.push('/trusted-contacts')}
          accessibilityRole="button"
          style={styles.utilityBtn}
        >
          <Ionicons name="people-outline" size={22} color={SOPAN_COLORS.navy} />
          <SopanText size={15} weight="700">
            {t.home.trustedHelp}
          </SopanText>
        </Pressable>

        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          style={styles.utilityBtn}
        >
          <Ionicons name="settings-outline" size={22} color={SOPAN_COLORS.navy} />
          <SopanText size={15} weight="700">
            {t.home.quickSettings}
          </SopanText>
        </Pressable>
      </View>
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  greetingBox: {
    gap: 4,
  },
  micHero: {
    minHeight: 84,
    borderRadius: SOPAN_RADII.xl,
    backgroundColor: SOPAN_COLORS.teal,
    padding: SOPAN_SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  micCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micTextBox: {
    flex: 1,
    gap: 2,
  },
  modeBanner: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modeText: {
    flex: 1,
  },
  switchPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: SOPAN_RADII.pill,
    backgroundColor: SOPAN_COLORS.tealDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionsList: {
    gap: SOPAN_SPACING.sm,
  },
  actionCard: {
    minHeight: 82,
    borderRadius: SOPAN_RADII.lg,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
    padding: SOPAN_SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionPressed: {
    backgroundColor: SOPAN_COLORS.surfaceMuted,
  },
  iconBadge: {
    width: 50,
    height: 50,
    borderRadius: SOPAN_RADII.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    flex: 1,
    gap: 2,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: SOPAN_SPACING.sm,
    marginTop: 4,
  },
  utilityBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
});
