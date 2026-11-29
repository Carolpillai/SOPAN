import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { getLanguageMetadata } from '@/i18n';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function UserProfileScreen() {
  const { profile, setPreferredName, language, t, scaledFont } = useSopan();
  const [nameInput, setNameInput] = useState(profile?.preferredName ?? '');
  const [savedBanner, setSavedBanner] = useState(false);

  const langMeta = getLanguageMetadata(language);

  const handleSaveName = async () => {
    await setPreferredName(nameInput);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2000);
  };

  return (
    <SopanScreenContainer title={t.settings.profileTitle}>
      <SopanCard>
        <SopanText size={16} weight="700" style={{ marginBottom: 8 }}>
          {t.onboarding.nameLabel}
        </SopanText>
        <View style={styles.nameRow}>
          <TextInput
            value={nameInput}
            onChangeText={setNameInput}
            placeholder={t.onboarding.namePlaceholder}
            placeholderTextColor={SOPAN_COLORS.textMuted}
            style={[styles.input, { fontSize: scaledFont(16) }]}
          />
          <SopanButton label={t.common.save} onPress={() => void handleSaveName()} />
        </View>
        {savedBanner ? (
          <SopanText size={14} weight="700" color={SOPAN_COLORS.safe} style={{ marginTop: 6 }}>
            {t.common.verified}
          </SopanText>
        ) : null}
      </SopanCard>

      <View style={styles.menuList}>
        <SopanButton
          label={`${t.settings.languageTitle}: ${langMeta.nativeName}`}
          variant="outline"
          icon="language-outline"
          onPress={() => router.push('/language')}
        />
        <SopanButton
          label={t.settings.accessibilityTitle}
          variant="outline"
          icon="eye-outline"
          onPress={() => router.push('/accessibility')}
        />
        <SopanButton
          label={t.settings.privacyTitle}
          variant="outline"
          icon="lock-closed-outline"
          onPress={() => router.push('/privacy')}
        />
        <SopanButton
          label={t.settings.permissionsTitle}
          variant="outline"
          icon="phone-portrait-outline"
          onPress={() => router.push('/permissions')}
        />
        <SopanButton
          label={t.settings.helpSupportTitle}
          variant="outline"
          icon="help-circle-outline"
          onPress={() => router.push('/help-support')}
        />
        <SopanButton
          label={t.progress.researchModeLink}
          variant="secondary"
          icon="analytics-outline"
          onPress={() => router.push('/research')}
        />
      </View>
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  nameRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    borderRadius: SOPAN_RADII.md,
    paddingHorizontal: 14,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
  menuList: {
    gap: SOPAN_SPACING.sm,
  },
});
