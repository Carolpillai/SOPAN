import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_SPACING } from '@/theme/tokens';

export default function ScreenUnderstandingScreen() {
  const {
    t,
    screenStatus,
    isScreenGuidanceActive,
    latestScreenSnapshot,
    latestScreenInterpretation,
    startScreenGuidance,
    stopScreenGuidance,
  } = useSopan();

  const handleToggleGuidance = async () => {
    if (isScreenGuidanceActive) {
      await stopScreenGuidance();
    } else {
      await startScreenGuidance();
    }
  };

  return (
    <SopanScreenContainer
      title={t.screenUnderstanding.title}
      subtitle={t.screenUnderstanding.subtitle}
      speakText={t.screenUnderstanding.subtitle}
    >
      <SopanCard tone="safe">
        <View style={styles.row}>
          <Ionicons name="shield-checkmark" size={24} color={SOPAN_COLORS.safe} />
          <SopanText size={14} weight="600" style={{ flex: 1 }}>
            {t.screenUnderstanding.safetyRuleNote}
          </SopanText>
        </View>
      </SopanCard>

      <SopanCard>
        <SopanText size={16} weight="700">
          Android Accessibility Engine:{' '}
          {screenStatus?.nativeModuleAvailable
            ? screenStatus.accessibilityEnabled
              ? t.common.verified
              : t.screenUnderstanding.permissionNeeded
            : 'Requires Android APK Build'}
        </SopanText>
        <View style={styles.btnStack}>
          {!screenStatus?.accessibilityEnabled ? (
            <SopanButton
              label={t.screenUnderstanding.enableAccess}
              variant="secondary"
              icon="settings-outline"
              onPress={() => router.push('/permissions')}
            />
          ) : null}

          <SopanButton
            label={
              isScreenGuidanceActive
                ? 'Stop Screen Share'
                : 'Start Screen Share'
            }
            icon={isScreenGuidanceActive ? 'stop-circle' : 'eye-outline'}
            variant={isScreenGuidanceActive ? 'danger' : 'primary'}
            onPress={() => void handleToggleGuidance()}
          />
        </View>
      </SopanCard>

      {latestScreenSnapshot ? (
        <SopanCard tone={latestScreenSnapshot.isSensitiveScreen ? 'danger' : 'tinted'}>
          {latestScreenSnapshot.isSensitiveScreen ? (
            <>
              <SopanText size={19} weight="800" color={SOPAN_COLORS.danger}>
                {t.screenUnderstanding.sensitiveBlockedTitle}
              </SopanText>
              <SopanText size={15} style={{ marginTop: 6 }}>
                {t.screenUnderstanding.sensitiveBlockedBody}
              </SopanText>
            </>
          ) : (
            <>
              <SopanText size={14} weight="700" color={SOPAN_COLORS.tealDark}>
                {t.screenUnderstanding.detectedApp}: {latestScreenSnapshot.screenTitle}
              </SopanText>
              {latestScreenInterpretation ? (
                <View style={styles.interpretBox}>
                  <SopanText size={16} weight="700">
                    {latestScreenInterpretation.summary}
                  </SopanText>
                  <SopanText size={16} weight="800" color={SOPAN_COLORS.tealDark}>
                    {t.screenUnderstanding.nextSuggestion}:{' '}
                    {latestScreenInterpretation.suggestedNextAction}
                  </SopanText>
                </View>
              ) : (
                <SopanText size={14} muted style={{ marginTop: 8 }}>
                  Reading screen…
                </SopanText>
              )}
            </>
          )}
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnStack: {
    gap: 10,
    marginTop: 12,
  },
  interpretBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: SOPAN_COLORS.border,
    gap: 6,
  },
});
