import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function LanguageSelectionScreen() {
  const { language, setLanguage, t } = useSopan();

  return (
    <SopanScreenContainer title={t.settings.languageTitle} subtitle={t.onboarding.chooseLanguageSubtitle}>
      <View style={styles.list}>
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
              style={[styles.item, selected && styles.itemSelected]}
            >
              <View style={styles.info}>
                <SopanText size={21} weight="800">
                  {lang.nativeName}
                </SopanText>
                <SopanText size={15} muted>
                  {lang.englishName} — {lang.greetingSample}
                </SopanText>
              </View>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={28}
                color={selected ? SOPAN_COLORS.teal : SOPAN_COLORS.textMuted}
              />
            </Pressable>
          );
        })}
      </View>

      <SopanButton
        label={t.common.save}
        icon="checkmark"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      />
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SOPAN_SPACING.sm,
  },
  item: {
    minHeight: 78,
    padding: SOPAN_SPACING.md,
    borderRadius: SOPAN_RADII.lg,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemSelected: {
    backgroundColor: SOPAN_COLORS.surfaceTinted,
    borderColor: SOPAN_COLORS.teal,
  },
  info: {
    flex: 1,
    paddingRight: 12,
  },
});
