import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenEngine, SopanEngineStatus } from '../../modules/sopan-screen-engine';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS } from '@/theme/tokens';

export default function PermissionsScreen() {
  const { t, updateConsent } = useSopan();
  const [status, setStatus] = useState<SopanEngineStatus | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStatus = async () => {
    setStatus(await SopanScreenEngine.getStatus());
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleOpenAccessibilitySettings = async () => {
    await updateConsent({ consentScreenAccess: true });
    const opened = await SopanScreenEngine.requestAccessibilityPermission();
    if (!opened) {
      setFeedback(
        Platform.OS === 'android'
          ? 'Native AccessibilityService requires an Expo Development Build (eas build --profile development). Demo screen mode works right now.'
          : 'Android Accessibility Settings are only available on Android devices.'
      );
    }
  };

  return (
    <SopanScreenContainer title={t.settings.permissionsTitle}>
      <SopanCard>
        <SopanText size={17} weight="800">
          1. Android Screen Guidance (AccessibilityService)
        </SopanText>
        <SopanText size={14} muted style={{ marginTop: 6 }}>
          Used only when you press “Start Screen Guidance” to read button labels on supported
          non-banking apps. Automatically pauses on banking, UPI, and password screens.
        </SopanText>
        <SopanText
          size={14}
          weight="700"
          color={status?.accessibilityEnabled ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
          style={{ marginTop: 8 }}
        >
          Status:{' '}
          {status?.accessibilityEnabled
            ? 'Enabled'
            : status?.nativeModuleAvailable
              ? 'Not enabled in Android Settings'
              : 'Development Build required for live Android service'}
        </SopanText>
        <View style={{ marginTop: 12, gap: 8 }}>
          <SopanButton
            label={t.screenUnderstanding.enableAccess}
            icon="settings-outline"
            onPress={() => void handleOpenAccessibilitySettings()}
          />
          <SopanButton
            label={t.common.retry}
            variant="outline"
            onPress={() => void loadStatus()}
          />
        </View>
      </SopanCard>

      <SopanCard>
        <SopanText size={17} weight="800">
          2. Microphone & Voice
        </SopanText>
        <SopanText size={14} muted style={{ marginTop: 6 }}>
          Used only when you tap Speak to SOPAN. Never listens in the background.
        </SopanText>
      </SopanCard>

      <SopanCard>
        <SopanText size={17} weight="800">
          3. Photos / Screenshots (Optional)
        </SopanText>
        <SopanText size={14} muted style={{ marginTop: 6 }}>
          Used only when you explicitly pick a screenshot to ask what is on a screen.
        </SopanText>
      </SopanCard>

      {feedback ? (
        <SopanCard tone="warning">
          <SopanText size={14}>{feedback}</SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}
