import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useSopan } from '@/context/SopanContext';
import { pickLang, SUPPORTED_LANGUAGES } from '@/i18n';
import { speechService } from '@/services/speech/speechService';
import { clearConversationHistory } from '@/storage/database';
import { SopanEngineStatus, SopanScreenEngine } from '../../modules/sopan-screen-engine';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function UserProfileScreen() {
  const {
    profile,
    setPreferredName,
    language,
    setLanguage,
    updateAccessibility,
    updateConsent,
    t,
    scaledFont,
  } = useSopan();

  const [nameInput, setNameInput] = useState(profile?.preferredName ?? '');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [screenStatus, setScreenStatus] = useState<SopanEngineStatus | null>(null);
  const [micGranted, setMicGranted] = useState<boolean | null>(null);
  const [mediaGranted, setMediaGranted] = useState<boolean | null>(null);

  const acc = profile?.accessibility;

  const refreshPermissions = useCallback(async () => {
    const engine = await SopanScreenEngine.getStatus();
    setScreenStatus(engine);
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
  }, []);

  useEffect(() => {
    void refreshPermissions();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshPermissions();
    });
    return () => sub.remove();
  }, [refreshPermissions]);

  const showTempNote = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 2200);
  };

  const handleSaveName = async () => {
    await setPreferredName(nameInput);
    showTempNote(
      pickLang(language, {
        en: 'Name saved',
        hi: 'नाम सहेजा गया',
        mr: 'नाव जतन केले',
      })
    );
  };

  const handleOpenScreenAccess = () => {
    if (Platform.OS !== 'android') {
      void SopanScreenEngine.requestAccessibilityPermission();
      return;
    }
    Alert.alert(
      pickLang(language, {
        en: 'Allow SOPAN to View Your Screen?',
        hi: 'क्या सोपान को स्क्रीन देखने की अनुमति दें?',
        mr: 'सोपानला स्क्रीन पाहण्याची परवानगी द्यायची का?',
      }),
      pickLang(language, {
        en: 'Tap "Downloaded apps" -> "SOPAN Screen Guidance" -> Turn ON.\n\nIf greyed out, tap "App Info" -> ⋮ -> "Allow restricted settings".',
        hi: '"Downloaded apps" -> "SOPAN Screen Guidance" -> चालू करें।\n\nअगर विकल्प बंद दिखे, तो "App Info" -> ⋮ -> "Allow restricted settings" दबाएं।',
        mr: '"Downloaded apps" -> "SOPAN Screen Guidance" -> सुरू करा.\n\nपर्याय बंद दिसल्यास, "App Info" -> ⋮ -> "Allow restricted settings" दाबा.',
      }),
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: pickLang(language, { en: 'App Info', hi: 'ऐप जानकारी', mr: 'अॅप माहिती' }),
          onPress: () => void Linking.openSettings(),
        },
        {
          text: pickLang(language, { en: 'Open Settings', hi: 'सेटिंग्स खोलें', mr: 'सेटिंग्ज उघडा' }),
          onPress: () => {
            void updateConsent({ consentScreenAccess: true });
            void SopanScreenEngine.requestAccessibilityPermission();
          },
        },
      ]
    );
  };

  const handleRequestMic = async () => {
    await updateAccessibility({ voiceOutputEnabled: true });
    const res = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
    setMicGranted(res.granted);
  };

  const handleRequestPhotos = async () => {
    const res = await ImagePicker.requestMediaLibraryPermissionsAsync().catch(() => ({
      granted: false,
    }));
    setMediaGranted(res.granted);
  };

  const handleClearChat = async () => {
    await clearConversationHistory();
    showTempNote(
      pickLang(language, {
        en: 'Conversation cleared',
        hi: 'बातचीत साफ़ हो गई',
        mr: 'संभाषण साफ झाले',
      })
    );
  };

  return (
    <SopanScreenContainer
      title={pickLang(language, { en: 'Settings', hi: 'सेटिंग्स', mr: 'सेटिंग्ज' })}
      autoSpeak={false}
    >
      {statusNote ? (
        <SopanCard tone="safe" style={styles.compactCard}>
          <SopanText size={13} weight="700" color={SOPAN_COLORS.safe}>
            {statusNote}
          </SopanText>
        </SopanCard>
      ) : null}

      {/* Language */}
      <SopanCard style={styles.compactCard}>
        <SopanText size={14} weight="800" style={styles.sectionLabel}>
          {t.settings.languageTitle}
        </SopanText>
        <View style={styles.chipRow}>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <Pressable
                key={lang.code}
                onPress={() => {
                  void setLanguage(lang.code);
                  void speechService.speak(lang.greetingSample, {
                    language: lang.code,
                    rate: acc?.speechRate ?? 0.9,
                  });
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <SopanText size={13} weight="700" color={active ? '#FFFFFF' : SOPAN_COLORS.navy}>
                  {lang.nativeName}
                </SopanText>
              </Pressable>
            );
          })}
        </View>
      </SopanCard>

      {/* Voice & Display */}
      <SopanCard style={styles.compactCard}>
        <SopanText size={14} weight="800" style={styles.sectionLabel}>
          {pickLang(language, {
            en: 'Voice & Display',
            hi: 'आवाज़ और डिस्प्ले',
            mr: 'आवाज आणि डिस्प्ले',
          })}
        </SopanText>

        <View style={styles.toggleRow}>
          <SopanText size={14} weight="600" style={{ flex: 1 }}>
            {t.settings.voiceOutput}
          </SopanText>
          <Switch
            value={acc?.voiceOutputEnabled ?? true}
            onValueChange={(val) => void updateAccessibility({ voiceOutputEnabled: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <SopanText size={14} weight="600" style={{ flex: 1 }}>
            {t.settings.highContrast}
          </SopanText>
          <Switch
            value={acc?.highContrast ?? false}
            onValueChange={(val) => void updateAccessibility({ highContrast: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <SopanText size={13} muted style={{ marginBottom: 6 }}>
          {t.settings.speechRateLabel}
        </SopanText>
        <View style={styles.chipRow}>
          {[
            { rate: 0.78, label: '0.8x' },
            { rate: 0.9, label: '0.9x' },
            { rate: 1.05, label: '1.0x' },
          ].map((opt) => {
            const active = Math.abs((acc?.speechRate ?? 0.9) - opt.rate) < 0.05;
            return (
              <Pressable
                key={opt.label}
                onPress={() => {
                  void updateAccessibility({ speechRate: opt.rate });
                  void speechService.speak(
                    pickLang(language, {
                      en: 'Voice speed updated.',
                      hi: 'आवाज़ की गति बदल दी गई है।',
                      mr: 'आवाजाचा वेग बदलला आहे.',
                    }),
                    {
                      language,
                      rate: opt.rate,
                    }
                  );
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <SopanText size={13} weight="700" color={active ? '#FFFFFF' : SOPAN_COLORS.navy}>
                  {opt.label}
                </SopanText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.divider} />

        <SopanText size={13} muted style={{ marginBottom: 6 }}>
          {t.settings.fontSizeLabel}
        </SopanText>
        <View style={styles.chipRow}>
          {(
            [
              { id: 'standard', label: t.settings.fontStandard },
              { id: 'large', label: t.settings.fontLarge },
              { id: 'extraLarge', label: t.settings.fontExtraLarge },
            ] as const
          ).map((item) => {
            const active = acc?.fontSize === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => void updateAccessibility({ fontSize: item.id })}
                style={[styles.chip, active && styles.chipActive]}
              >
                <SopanText size={13} weight="700" color={active ? '#FFFFFF' : SOPAN_COLORS.navy}>
                  {item.label}
                </SopanText>
              </Pressable>
            );
          })}
        </View>
      </SopanCard>

      {/* Permissions (Compact) */}
      <SopanCard style={styles.compactCard}>
        <View style={styles.sectionHeader}>
          <SopanText size={14} weight="800">
            {t.settings.permissionsTitle}
          </SopanText>
          <Pressable onPress={() => router.push('/permissions')}>
            <SopanText size={12} weight="700" color={SOPAN_COLORS.tealDark}>
              {pickLang(language, { en: 'Details', hi: 'विवरण', mr: 'तपशील' })}
            </SopanText>
          </Pressable>
        </View>

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <SopanText size={14} weight="600">
              {pickLang(language, { en: 'Screen Access', hi: 'स्क्रीन अनुमति', mr: 'स्क्रीन परवानगी' })}
            </SopanText>
            <SopanText
              size={12}
              weight="700"
              color={screenStatus?.accessibilityEnabled ? SOPAN_COLORS.safe : SOPAN_COLORS.warning}
            >
              {screenStatus?.accessibilityEnabled
                ? pickLang(language, { en: 'Enabled', hi: 'चालू है', mr: 'सुरू आहे' })
                : pickLang(language, { en: 'Not enabled', hi: 'बंद है', mr: 'बंद आहे' })}
            </SopanText>
          </View>
          <Pressable
            onPress={handleOpenScreenAccess}
            style={[
              styles.smallBtn,
              screenStatus?.accessibilityEnabled && styles.smallBtnDone,
            ]}
          >
            <SopanText
              size={12}
              weight="700"
              color={screenStatus?.accessibilityEnabled ? SOPAN_COLORS.tealDark : '#FFFFFF'}
            >
              {screenStatus?.accessibilityEnabled
                ? pickLang(language, { en: 'Settings', hi: 'सेटिंग्स', mr: 'सेटिंग्ज' })
                : pickLang(language, { en: 'Enable', hi: 'चालू करें', mr: 'सुरू करा' })}
            </SopanText>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <SopanText size={14} weight="600">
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
                ? pickLang(language, { en: 'Allowed', hi: 'चालू', mr: 'सुरू' })
                : pickLang(language, { en: 'Allow', hi: 'अनुमति दें', mr: 'परवानगी द्या' })}
            </SopanText>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <SopanText size={14} weight="600">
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
                ? pickLang(language, { en: 'Allowed', hi: 'चालू', mr: 'सुरू' })
                : pickLang(language, { en: 'Allow', hi: 'अनुमति दें', mr: 'परवानगी द्या' })}
            </SopanText>
          </Pressable>
        </View>
      </SopanCard>

      {/* Name */}
      <SopanCard style={styles.compactCard}>
        <SopanText size={14} weight="800" style={styles.sectionLabel}>
          {t.onboarding.nameLabel}
        </SopanText>
        <View style={styles.nameRow}>
          <TextInput
            value={nameInput}
            onChangeText={setNameInput}
            placeholder={t.onboarding.namePlaceholder}
            placeholderTextColor={SOPAN_COLORS.textMuted}
            style={[styles.input, { fontSize: scaledFont(14) }]}
          />
          <Pressable onPress={() => void handleSaveName()} style={styles.smallBtn}>
            <SopanText size={13} weight="700" color="#FFFFFF">
              {t.common.save}
            </SopanText>
          </Pressable>
        </View>
      </SopanCard>

      {/* Compact Links */}
      <SopanCard style={styles.compactCard}>
        {[
          { label: t.home.trustedHelp, icon: 'people-outline' as const, onPress: () => router.push('/trusted-contacts') },
          { label: t.home.actionStaySafe, icon: 'shield-checkmark-outline' as const, onPress: () => router.push('/safety-centre') },
          { label: t.settings.privacyTitle, icon: 'lock-closed-outline' as const, onPress: () => router.push('/privacy') },
          { label: t.settings.helpSupportTitle, icon: 'help-circle-outline' as const, onPress: () => router.push('/help-support') },
          { label: t.settings.clearHistory, icon: 'trash-outline' as const, onPress: () => void handleClearChat() },
        ].map((item, idx) => (
          <React.Fragment key={item.label}>
            {idx > 0 ? <View style={styles.divider} /> : null}
            <Pressable onPress={item.onPress} style={styles.linkRow}>
              <Ionicons name={item.icon} size={18} color={SOPAN_COLORS.navy} />
              <SopanText size={14} weight="600" style={{ flex: 1 }}>
                {item.label}
              </SopanText>
              <Ionicons name="chevron-forward" size={16} color={SOPAN_COLORS.textMuted} />
            </Pressable>
          </React.Fragment>
        ))}
      </SopanCard>
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    padding: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionLabel: {
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: SOPAN_RADII.sm,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
  },
  chipActive: {
    backgroundColor: SOPAN_COLORS.teal,
    borderColor: SOPAN_COLORS.tealDark,
  },
  toggleRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  permRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  permInfo: {
    flex: 1,
    gap: 1,
  },
  smallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: SOPAN_RADII.sm,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallBtnDone: {
    backgroundColor: SOPAN_COLORS.tealLight,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.teal,
  },
  divider: {
    height: 1,
    backgroundColor: SOPAN_COLORS.border,
    marginVertical: 6,
  },
  nameRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
    borderRadius: SOPAN_RADII.sm,
    paddingHorizontal: 12,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
  linkRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
