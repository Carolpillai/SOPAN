import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { pickLang, SUPPORTED_LANGUAGES, SupportedLanguage } from '@/i18n';
import { speechService } from '@/services/speech/speechService';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

function getLandingPrompt(lang: SupportedLanguage): string {
  return pickLang(lang, {
    en: 'Welcome to SOPAN. Choose your language, type your name, and tap Start.',
    hi: 'सोपान में आपका स्वागत है। अपनी भाषा चुनें, अपना नाम लिखें, और सोपान शुरू करें दबाएं।',
    mr: 'सोपानमध्ये तुमचे स्वागत आहे. तुमची भाषा निवडा, तुमचे नाव लिहा आणि सोपान सुरू करा दाबा.',
  });
}

export function LandingScreen() {
  const {
    isReady,
    profile,
    language,
    setLanguage,
    setPreferredName,
    completeOnboarding,
    t,
    scaledFont,
  } = useSopan();

  const [nameInput, setNameInput] = useState(profile?.preferredName ?? '');
  const [hasTyped, setHasTyped] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const hasAutoSpokenRef = useRef(false);

  useEffect(() => {
    if (isReady && profile && !hasTyped) {
      setNameInput(profile.preferredName ?? '');
    }
  }, [isReady, profile, hasTyped]);

  useEffect(() => {
    if (!isReady || hasAutoSpokenRef.current) return;
    if (!(profile?.accessibility.voiceOutputEnabled ?? true)) return;
    hasAutoSpokenRef.current = true;
    void speechService.speak(getLandingPrompt(language), {
      language,
      rate: profile?.accessibility.speechRate ?? 0.9,
    });
  }, [isReady, language, profile?.accessibility.speechRate, profile?.accessibility.voiceOutputEnabled]);

  const handleSelectLanguage = (code: SupportedLanguage) => {
    void setLanguage(code);
    if (profile?.accessibility.voiceOutputEnabled ?? true) {
      void speechService.speak(getLandingPrompt(code), {
        language: code,
        rate: profile?.accessibility.speechRate ?? 0.9,
      });
    }
  };

  const handleContinue = async () => {
    if (isContinuing) return;
    setIsContinuing(true);
    try {
      await setPreferredName(nameInput);
      await completeOnboarding();
      router.replace('/home');
    } finally {
      setIsContinuing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View pointerEvents="none" style={styles.watercolorLayer}>
        <View style={styles.blobTopRight} />
        <View style={styles.blobBottomLeft} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Header */}
          <View style={styles.brandRow}>
            <View style={styles.emblem}>
              <Ionicons name="compass-outline" size={30} color="#FFFFFF" />
            </View>
            <View style={styles.brandTextWrap}>
              <SopanText size={24} weight="800" color={SOPAN_COLORS.navy}>
                {t.appName}
              </SopanText>
              <SopanText size={13} muted>
                {t.onboarding.welcomeTitle}
              </SopanText>
            </View>
            <Pressable
              onPress={() =>
                void speechService.speak(getLandingPrompt(language), {
                  language,
                  rate: profile?.accessibility.speechRate ?? 0.9,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t.common.speakAloud}
              style={styles.speakBtn}
            >
              <Ionicons name="volume-high" size={22} color={SOPAN_COLORS.tealDark} />
            </Pressable>
          </View>

          {/* Language Selection */}
          <SopanCard style={styles.card}>
            <SopanText size={17} weight="800" style={styles.sectionTitle}>
              {t.onboarding.chooseLanguageTitle}
            </SopanText>
            <View style={styles.langList}>
              {SUPPORTED_LANGUAGES.map((lang) => {
                const selected = language === lang.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => handleSelectLanguage(lang.code)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.langOption, selected && styles.langOptionSelected]}
                  >
                    <View>
                      <SopanText size={18} weight="800" color={SOPAN_COLORS.navy}>
                        {lang.nativeName}
                      </SopanText>
                      <SopanText size={13} muted>
                        {lang.englishName}
                      </SopanText>
                    </View>
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={24}
                      color={selected ? SOPAN_COLORS.teal : SOPAN_COLORS.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </SopanCard>

          {/* Name Input */}
          <SopanCard style={styles.card}>
            <SopanText size={17} weight="800" style={styles.sectionTitle}>
              {pickLang(language, {
                en: 'Your Name',
                hi: 'आपका नाम',
                mr: 'तुमचे नाव',
              })}
            </SopanText>
            <TextInput
              value={nameInput}
              onChangeText={(text) => {
                setHasTyped(true);
                setNameInput(text);
              }}
              placeholder={t.onboarding.namePlaceholder}
              placeholderTextColor={SOPAN_COLORS.textMuted}
              returnKeyType="done"
              onSubmitEditing={() => void handleContinue()}
              autoCapitalize="words"
              style={[styles.input, { fontSize: scaledFont(17) }]}
            />
          </SopanCard>

          <SopanButton
            label={t.onboarding.getStarted}
            icon="arrow-forward"
            disabled={isContinuing}
            onPress={() => void handleContinue()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: SOPAN_COLORS.background,
  },
  flex: {
    flex: 1,
  },
  watercolorLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  blobTopRight: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: SOPAN_COLORS.watercolorBlobPink,
  },
  blobBottomLeft: {
    position: 'absolute',
    bottom: -70,
    left: -50,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: SOPAN_COLORS.watercolorBlobBeige,
  },
  scrollContent: {
    padding: SOPAN_SPACING.lg,
    gap: SOPAN_SPACING.md,
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  emblem: {
    width: 52,
    height: 52,
    borderRadius: SOPAN_RADII.lg,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandTextWrap: {
    flex: 1,
  },
  speakBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surfaceTinted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    padding: SOPAN_SPACING.md,
  },
  sectionTitle: {
    marginBottom: 10,
  },
  langList: {
    gap: 10,
  },
  langOption: {
    minHeight: 60,
    borderRadius: SOPAN_RADII.md,
    paddingHorizontal: SOPAN_SPACING.md,
    paddingVertical: 10,
    backgroundColor: SOPAN_COLORS.background,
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
  input: {
    minHeight: 54,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    paddingHorizontal: SOPAN_SPACING.md,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
});
