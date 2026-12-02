import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, View } from 'react-native';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useSopan } from '@/context/SopanContext';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenEngine, SopanEngineStatus } from '../../modules/sopan-screen-engine';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS } from '@/theme/tokens';

export default function PermissionsScreen() {
  const { t, language, profile, updateAccessibility, updateConsent } = useSopan();
  const [status, setStatus] = useState<SopanEngineStatus | null>(null);
  const [micGranted, setMicGranted] = useState<boolean | null>(null);
  const [mediaGranted, setMediaGranted] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStatus = useCallback(async (): Promise<SopanEngineStatus> => {
    const engineStatus = await SopanScreenEngine.getStatus();
    setStatus(engineStatus);

    try {
      const mic = await getRecordingPermissionsAsync();
      setMicGranted(mic.granted);
    } catch {
      setMicGranted(false);
    }

    try {
      const media = await ImagePicker.getMediaLibraryPermissionsAsync();
      setMediaGranted(media.granted);
    } catch {
      setMediaGranted(false);
    }

    return engineStatus;
  }, []);

  useEffect(() => {
    void loadStatus();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadStatus();
      }
    });
    return () => {
      sub.remove();
    };
  }, [loadStatus]);

  const launchAccessibilitySettings = async () => {
    await updateConsent({ consentScreenAccess: true });
    const opened = await SopanScreenEngine.requestAccessibilityPermission();
    if (!opened) {
      setFeedback(
        Platform.OS === 'android'
          ? 'Native AccessibilityService requires an Android APK or Development Build. Demo screen mode works right now.'
          : 'Android Accessibility Settings are only available on Android devices.'
      );
    }
  };

  const handleOpenAccessibilitySettings = (latestStatus?: SopanEngineStatus) => {
    const activeStatus = latestStatus ?? status;
    if (Platform.OS !== 'android') {
      void launchAccessibilitySettings();
      return;
    }

    if (!activeStatus?.nativeModuleAvailable) {
      void launchAccessibilitySettings();
      return;
    }

    const promptText =
      'SOPAN needs Screen Access to read button labels on non-banking apps and guide you step by step. ' +
      'On the next screen, tap Downloaded apps, choose SOPAN Screen Guidance, and turn it on.';

    if (profile?.accessibility.voiceOutputEnabled ?? true) {
      void speechService.speak(promptText, {
        language,
        rate: profile?.accessibility.speechRate ?? 0.9,
      });
    }

    Alert.alert(
      'Allow SOPAN to View Your Screen?',
      'SOPAN needs Screen Access to see buttons on non-banking apps and guide you step-by-step (passwords and banking apps are always blocked).\n\n' +
        'On the next screen:\n' +
        '1. Tap "Downloaded apps" (or Installed services)\n' +
        '2. Tap "SOPAN Screen Guidance"\n' +
        '3. Turn it ON\n\n' +
        'If Android says "Restricted setting", tap "Open App Info" below, tap the ⋮ menu at top-right, and choose "Allow restricted settings".',
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: 'Open App Info',
          onPress: () => {
            void Linking.openSettings();
          },
        },
        {
          text: 'Open Screen Access',
          onPress: () => {
            void launchAccessibilitySettings();
          },
        },
      ]
    );
  };

  const handleRequestMic = async () => {
    await updateAccessibility({ voiceOutputEnabled: true });
    try {
      const res = await requestRecordingPermissionsAsync();
      setMicGranted(res.granted);
      if (!res.granted) {
        setFeedback('Microphone permission was denied. You can enable it in App Info settings.');
      } else {
        setFeedback(null);
      }
      return res.granted;
    } catch {
      setMicGranted(false);
      return false;
    }
  };

  const handleRequestPhotos = async () => {
    try {
      const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
      setMediaGranted(res.granted);
      if (!res.granted) {
        setFeedback('Photo library permission was denied. You can enable it in App Info settings.');
      }
      return res.granted;
    } catch {
      setMediaGranted(false);
      return false;
    }
  };

  const handleAcceptAllPermissions = async () => {
    setFeedback(null);
    await updateAccessibility({ voiceOutputEnabled: true });
    await updateConsent({ consentScreenAccess: true });

    await handleRequestMic();
    await handleRequestPhotos();
    const latestStatus = await loadStatus();

    if (Platform.OS === 'android' && latestStatus.nativeModuleAvailable && !latestStatus.accessibilityEnabled) {
      handleOpenAccessibilitySettings(latestStatus);
    } else {
      setFeedback('Voice guidance and permissions are enabled.');
    }
  };

  return (
    <SopanScreenContainer
      title={t.settings.permissionsTitle}
      speakText="Permissions and screen access. Tap Accept All Permissions to turn on voice and microphone, or tap Set Up Screen Access to allow SOPAN to see your screen."
    >
      <SopanCard tone="tinted">
        <SopanText size={16} weight="700">
          Quick Setup
        </SopanText>
        <SopanText size={14} muted style={{ marginTop: 4 }}>
          Turns on spoken voice guidance and prompts you to accept Microphone, Photos, and Screen
          Access.
        </SopanText>
        <View style={{ marginTop: 12 }}>
          <SopanButton
            label="Accept All Permissions & Turn On Voice"
            icon="checkmark-done-outline"
            onPress={() => void handleAcceptAllPermissions()}
          />
        </View>
      </SopanCard>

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
              : 'Development / Standalone APK required for live Android service'}
        </SopanText>
        <View style={{ marginTop: 12, gap: 8 }}>
          <SopanButton
            label={t.screenUnderstanding.enableAccess}
            icon="settings-outline"
            onPress={() => handleOpenAccessibilitySettings()}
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
        <SopanText
          size={14}
          weight="700"
          color={micGranted ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
          style={{ marginTop: 8 }}
        >
          Status: {micGranted ? 'Granted' : 'Permission needed'}
        </SopanText>
        <View style={{ marginTop: 12 }}>
          <SopanButton
            label={micGranted ? 'Microphone Granted' : 'Allow Microphone & Voice'}
            icon="mic-outline"
            variant={micGranted ? 'secondary' : 'primary'}
            onPress={() => void handleRequestMic()}
          />
        </View>
      </SopanCard>

      <SopanCard>
        <SopanText size={17} weight="800">
          3. Photos / Screenshots (Optional)
        </SopanText>
        <SopanText size={14} muted style={{ marginTop: 6 }}>
          Used only when you explicitly pick a screenshot to ask what is on a screen.
        </SopanText>
        <SopanText
          size={14}
          weight="700"
          color={mediaGranted ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
          style={{ marginTop: 8 }}
        >
          Status: {mediaGranted ? 'Granted' : 'Not granted yet'}
        </SopanText>
        <View style={{ marginTop: 12 }}>
          <SopanButton
            label={mediaGranted ? 'Photos Access Granted' : 'Allow Photos Access'}
            icon="images-outline"
            variant={mediaGranted ? 'secondary' : 'outline'}
            onPress={() => void handleRequestPhotos()}
          />
        </View>
      </SopanCard>

      {feedback ? (
        <SopanCard tone="warning">
          <SopanText size={14}>{feedback}</SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}
