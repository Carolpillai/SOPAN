import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useSopan } from '@/context/SopanContext';
import { pickLang } from '@/i18n';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenEngine, SopanEngineStatus } from '../../modules/sopan-screen-engine';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SOPAN_COLORS, SOPAN_RADII } from '@/theme/tokens';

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
          ? 'Native AccessibilityService requires an Android APK or Development Build.'
          : 'Android Accessibility Settings are only available on Android devices.'
      );
    }
  };

  const handleOpenAccessibilitySettings = (latestStatus?: SopanEngineStatus) => {
    const activeStatus = latestStatus ?? status;
    if (Platform.OS !== 'android' || !activeStatus?.nativeModuleAvailable) {
      void launchAccessibilitySettings();
      return;
    }

    if (profile?.accessibility.voiceOutputEnabled ?? true) {
      void speechService.speak(
        pickLang(language, {
          en: 'Tap Downloaded apps, choose SOPAN Screen Guidance, and turn it on.',
          hi: 'अब Downloaded apps दबाएं, फिर SOPAN Screen Guidance चुनकर चालू करें।',
          mr: 'आता Downloaded apps दाबा, नंतर SOPAN Screen Guidance निवडून सुरू करा.',
        }),
        {
          language,
          rate: profile?.accessibility.speechRate ?? 0.9,
        }
      );
    }

    Alert.alert(
      pickLang(language, {
        en: 'Allow SOPAN to View Your Screen?',
        hi: 'क्या सोपान को स्क्रीन देखने की अनुमति दें?',
        mr: 'सोपानला स्क्रीन पाहण्याची परवानगी द्यायची का?',
      }),
      pickLang(language, {
        en:
          'SOPAN needs Screen Access to read non-banking apps and guide you step-by-step.\n\n' +
          '1. Tap "Downloaded apps"\n' +
          '2. Tap "SOPAN Screen Guidance"\n' +
          '3. Turn it ON\n\n' +
          'If greyed out ("Restricted setting"), tap "Open App Info" -> ⋮ -> "Allow restricted settings".',
        hi:
          'बोलकर मदद करने के लिए स्क्रीन अनुमति ज़रूरी है (बैंकिंग और पासवर्ड हमेशा सुरक्षित रहते हैं)।\n\n' +
          '1. "Downloaded apps" दबाएं\n' +
          '2. "SOPAN Screen Guidance" चुनें\n' +
          '3. इसे चालू (ON) करें\n\n' +
          'यदि यह बंद दिखे, तो "App Info" -> ⋮ -> "Allow restricted settings" दबाएं।',
        mr:
          'बोलून मदत करण्यासाठी स्क्रीन परवानगी आवश्यक आहे (बँकिंग व पासवर्ड नेहमी सुरक्षित असतात).\n\n' +
          '1. "Downloaded apps" दाबा\n' +
          '2. "SOPAN Screen Guidance" निवडा\n' +
          '3. ते सुरू (ON) करा\n\n' +
          'बंद दिसल्यास "App Info" -> ⋮ -> "Allow restricted settings" दाबा.',
      }),
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: pickLang(language, { en: 'Open App Info', hi: 'App Info खोलें', mr: 'App Info उघडा' }),
          onPress: () => void Linking.openSettings(),
        },
        {
          text: pickLang(language, {
            en: 'Open Screen Access',
            hi: 'स्क्रीन सेटिंग खोलें',
            mr: 'स्क्रीन सेटिंग उघडा',
          }),
          onPress: () => void launchAccessibilitySettings(),
        },
      ]
    );
  };

  const handleRequestMic = async () => {
    await updateAccessibility({ voiceOutputEnabled: true });
    try {
      const res = await requestRecordingPermissionsAsync();
      setMicGranted(res.granted);
      setFeedback(res.granted ? null : 'Microphone permission was denied.');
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
      speakText={pickLang(language, {
        en: 'Permissions. Tap Accept All to allow voice and screen access.',
        hi: 'अनुमतियाँ। आवाज़ और स्क्रीन मदद चालू करने के लिए ऊपर वाला बटन दबाएं।',
        mr: 'परवानग्या. आवाज आणि स्क्रीन मदत सुरू करण्यासाठी वरचे बटण दाबा.',
      })}
    >
      <Pressable onPress={() => void handleAcceptAllPermissions()} style={styles.acceptAllBtn}>
        <SopanText size={14} weight="800" color="#FFFFFF">
          {pickLang(language, {
            en: 'Accept All & Turn On Voice',
            hi: 'सभी अनुमतियाँ दें और आवाज़ चालू करें',
            mr: 'सर्व परवानग्या द्या आणि आवाज सुरू करा',
          })}
        </SopanText>
      </Pressable>

      <SopanCard style={styles.compactCard}>
        <View style={styles.row}>
          <View style={styles.info}>
            <SopanText size={14} weight="800">
              {pickLang(language, {
                en: 'Screen Access',
                hi: 'स्क्रीन देखने की अनुमति',
                mr: 'स्क्रीन पाहण्याची परवानगी',
              })}
            </SopanText>
            <SopanText
              size={12}
              weight="700"
              color={status?.accessibilityEnabled ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
            >
              {status?.accessibilityEnabled
                ? pickLang(language, { en: 'Enabled', hi: 'चालू है', mr: 'सुरू आहे' })
                : pickLang(language, { en: 'Not enabled', hi: 'बंद है', mr: 'बंद आहे' })}
            </SopanText>
          </View>
          <View style={styles.actions}>
            <Pressable
              onPress={() => handleOpenAccessibilitySettings()}
              style={styles.smallBtn}
            >
              <SopanText size={12} weight="700" color="#FFFFFF">
                {pickLang(language, { en: 'Set Up', hi: 'सेट करें', mr: 'सेट करा' })}
              </SopanText>
            </Pressable>
            <Pressable onPress={() => void loadStatus()} style={styles.smallOutlineBtn}>
              <SopanText size={12} weight="700" color={SOPAN_COLORS.navy}>
                {pickLang(language, { en: 'Refresh', hi: 'जांचें', mr: 'तपासा' })}
              </SopanText>
            </Pressable>
          </View>
        </View>
      </SopanCard>

      <SopanCard style={styles.compactCard}>
        <View style={styles.row}>
          <View style={styles.info}>
            <SopanText size={14} weight="800">
              {pickLang(language, { en: 'Microphone', hi: 'माइक', mr: 'माइक' })}
            </SopanText>
            <SopanText
              size={12}
              weight="700"
              color={micGranted ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
            >
              {micGranted
                ? pickLang(language, { en: 'Granted', hi: 'अनुमति मिली', mr: 'परवानगी दिली' })
                : pickLang(language, { en: 'Needed', hi: 'ज़रूरी है', mr: 'आवश्यक आहे' })}
            </SopanText>
          </View>
          <Pressable
            onPress={() => void handleRequestMic()}
            style={[styles.smallBtn, micGranted && styles.smallBtnDone]}
          >
            <SopanText size={12} weight="700" color={micGranted ? SOPAN_COLORS.tealDark : '#FFFFFF'}>
              {micGranted
                ? pickLang(language, { en: 'Granted', hi: 'चालू', mr: 'सुरू' })
                : pickLang(language, { en: 'Allow', hi: 'अनुमति दें', mr: 'परवानगी द्या' })}
            </SopanText>
          </Pressable>
        </View>
      </SopanCard>

      <SopanCard style={styles.compactCard}>
        <View style={styles.row}>
          <View style={styles.info}>
            <SopanText size={14} weight="800">
              {pickLang(language, { en: 'Photos', hi: 'फ़ोटो', mr: 'फोटो' })}
            </SopanText>
            <SopanText
              size={12}
              weight="700"
              color={mediaGranted ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
            >
              {mediaGranted
                ? pickLang(language, { en: 'Granted', hi: 'अनुमति मिली', mr: 'परवानगी दिली' })
                : pickLang(language, { en: 'Optional', hi: 'वैकल्पिक', mr: 'ऐच्छिक' })}
            </SopanText>
          </View>
          <Pressable
            onPress={() => void handleRequestPhotos()}
            style={[styles.smallBtn, mediaGranted && styles.smallBtnDone]}
          >
            <SopanText
              size={12}
              weight="700"
              color={mediaGranted ? SOPAN_COLORS.tealDark : '#FFFFFF'}
            >
              {mediaGranted
                ? pickLang(language, { en: 'Granted', hi: 'चालू', mr: 'सुरू' })
                : pickLang(language, { en: 'Allow', hi: 'अनुमति दें', mr: 'परवानगी द्या' })}
            </SopanText>
          </Pressable>
        </View>
      </SopanCard>

      {feedback ? (
        <SopanCard tone="warning" style={styles.compactCard}>
          <SopanText size={13}>{feedback}</SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  acceptAllBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.teal,
    alignItems: 'center',
  },
  compactCard: {
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: 6,
    alignItems: 'flex-end',
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: SOPAN_RADII.sm,
    backgroundColor: SOPAN_COLORS.teal,
    alignItems: 'center',
  },
  smallBtnDone: {
    backgroundColor: SOPAN_COLORS.tealLight,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.teal,
  },
  smallOutlineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: SOPAN_RADII.sm,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surface,
    alignItems: 'center',
  },
});
