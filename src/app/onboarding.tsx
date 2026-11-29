import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function OnboardingScreen() {
  const {
    t,
    language,
    setLanguage,
    profile,
    setPreferredName,
    updateAccessibility,
    completeOnboarding,
    scaledFont,
  } = useSopan();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [nameInput, setNameInput] = useState(profile?.preferredName ?? '');

  const handleFinish = async () => {
    if (nameInput.trim()) {
      await setPreferredName(nameInput);
    }
    await completeOnboarding();
    router.replace('/home');
  };

  return (
    <SopanScreenContainer
      title={t.onboarding.welcomeTitle}
      showBack={step > 1}
      speakText={
        step === 1
          ? `${t.onboarding.welcomeTitle}. ${t.onboarding.welcomeSubtitle}`
          : step === 2
            ? t.onboarding.chooseLanguageTitle
            : t.onboarding.accessibilityTitle
      }
    >
      {step === 1 ? (
        <View style={styles.section}>
          <SopanCard tone="tinted">
            <SopanText size={18} weight="700">
              {t.onboarding.welcomeSubtitle}
            </SopanText>
          </SopanCard>

          <SopanCard>
            <View style={styles.promiseRow}>
              <Ionicons name="checkmark-circle" size={26} color={SOPAN_COLORS.teal} />
              <SopanText size={16} style={styles.promiseText}>
                {t.onboarding.promise1}
              </SopanText>
            </View>
            <View style={styles.promiseRow}>
              <Ionicons name="school-outline" size={26} color={SOPAN_COLORS.teal} />
              <SopanText size={16} style={styles.promiseText}>
                {t.onboarding.promise2}
              </SopanText>
            </View>
            <View style={styles.promiseRow}>
              <Ionicons name="shield-checkmark" size={26} color={SOPAN_COLORS.safe} />
              <SopanText size={16} style={styles.promiseText}>
                {t.onboarding.promise3}
              </SopanText>
            </View>
          </SopanCard>

          <SopanButton label={t.common.continue} icon="arrow-forward" onPress={() => setStep(2)} />
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.section}>
          <SopanText size={20} weight="700">
            {t.onboarding.chooseLanguageTitle}
          </SopanText>
          <SopanText size={15} muted>
            {t.onboarding.chooseLanguageSubtitle}
          </SopanText>

          {SUPPORTED_LANGUAGES.map((lang) => {
            const selected = language === lang.code;
            return (
              <Pressable
                key={lang.code}
                onPress={() => {
                  void setLanguage(lang.code);
                  void speechService.speak(lang.greetingSample, { language: lang.code, rate: 0.9 });
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.langOption,
                  selected && styles.langOptionSelected,
                ]}
              >
                <View>
                  <SopanText size={20} weight="800">
                    {lang.nativeName}
                  </SopanText>
                  <SopanText size={14} muted>
                    {lang.englishName} — {lang.greetingSample}
                  </SopanText>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={26}
                  color={selected ? SOPAN_COLORS.teal : SOPAN_COLORS.textMuted}
                />
              </Pressable>
            );
          })}

          <SopanButton label={t.common.continue} icon="arrow-forward" onPress={() => setStep(3)} />
          <SopanButton label={t.common.back} variant="outline" onPress={() => setStep(1)} />
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.section}>
          <SopanText size={20} weight="700">
            {t.onboarding.accessibilityTitle}
          </SopanText>
          <SopanText size={15} muted>
            {t.onboarding.accessibilitySubtitle}
          </SopanText>

          <SopanCard>
            <SopanText size={16} weight="700" style={styles.fieldLabel}>
              {t.onboarding.nameLabel}
            </SopanText>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder={t.onboarding.namePlaceholder}
              placeholderTextColor={SOPAN_COLORS.textMuted}
              style={[styles.input, { fontSize: scaledFont(17) }]}
            />
          </SopanCard>

          <SopanCard>
            <SopanText size={16} weight="700" style={styles.fieldLabel}>
              {t.settings.fontSizeLabel}
            </SopanText>
            <View style={styles.presetRow}>
              {(
                [
                  { id: 'standard', label: t.settings.fontStandard },
                  { id: 'large', label: t.settings.fontLarge },
                  { id: 'extraLarge', label: t.settings.fontExtraLarge },
                ] as const
              ).map((preset) => {
                const active = profile?.accessibility.fontSize === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => void updateAccessibility({ fontSize: preset.id })}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                  >
                    <SopanText
                      size={15}
                      weight="700"
                      color={active ? '#FFFFFF' : SOPAN_COLORS.navy}
                    >
                      {preset.label}
                    </SopanText>
                  </Pressable>
                );
              })}
            </View>
          </SopanCard>

          <SopanButton
            label={t.onboarding.getStarted}
            icon="checkmark-circle"
            onPress={() => void handleFinish()}
          />
          <SopanButton label={t.common.back} variant="outline" onPress={() => setStep(2)} />
        </View>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SOPAN_SPACING.md,
  },
  promiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  promiseText: {
    flex: 1,
  },
  langOption: {
    minHeight: 72,
    borderRadius: SOPAN_RADII.lg,
    padding: SOPAN_SPACING.md,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  langOptionSelected: {
    borderColor: SOPAN_COLORS.teal,
    backgroundColor: SOPAN_COLORS.surfaceTinted,
  },
  fieldLabel: {
    marginBottom: 8,
  },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    paddingHorizontal: SOPAN_SPACING.md,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  presetChip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 16,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: SOPAN_COLORS.teal,
    borderColor: SOPAN_COLORS.tealDark,
  },
});
