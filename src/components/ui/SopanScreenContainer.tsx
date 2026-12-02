import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { speechService } from '@/services/speech/speechService';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

interface SopanScreenContainerProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  speakText?: string;
  autoSpeak?: boolean;
  scrollable?: boolean;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export function SopanScreenContainer({
  title,
  subtitle,
  showBack = true,
  speakText,
  autoSpeak = true,
  scrollable = true,
  headerRight,
  children,
}: SopanScreenContainerProps) {
  const { scaledFont, profile, language, t } = useSopan();
  const highContrast = profile?.accessibility.highContrast ?? false;
  const voiceEnabled = profile?.accessibility.voiceOutputEnabled ?? true;
  const speechRate = profile?.accessibility.speechRate ?? 0.9;
  const bg = highContrast ? SOPAN_COLORS.highContrastBg : SOPAN_COLORS.background;
  const textColor = highContrast ? SOPAN_COLORS.highContrastText : SOPAN_COLORS.navy;
  const lastAutoSpokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!autoSpeak || !voiceEnabled) return;
    const textToRead = speakText?.trim();
    if (!textToRead || lastAutoSpokenRef.current === textToRead) return;
    lastAutoSpokenRef.current = textToRead;
    void speechService.speak(textToRead, {
      language,
      rate: speechRate,
    });
  }, [autoSpeak, voiceEnabled, speakText, language, speechRate]);

  const handleSpeak = () => {
    const textToRead = speakText || `${title}. ${subtitle ?? ''}`;
    void speechService.speak(textToRead, {
      language,
      rate: speechRate,
    });
  };

  const body = (
    <View style={[styles.contentInner, !scrollable && styles.contentInnerFill]}>
      {subtitle ? (
        <Text
          style={[
            styles.subtitle,
            {
              color: highContrast ? SOPAN_COLORS.highContrastText : SOPAN_COLORS.navySecondary,
              fontSize: scaledFont(16),
              lineHeight: scaledFont(23),
            },
          ]}
        >
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['top', 'bottom']}>
      {!highContrast ? (
        <View pointerEvents="none" style={styles.watercolorLayer}>
          <View style={styles.blobTopRight} />
          <View style={styles.blobBottomLeft} />
        </View>
      ) : null}
      <View style={styles.header}>
        {showBack ? (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}

        <Text
          numberOfLines={2}
          style={[
            styles.headerTitle,
            {
              color: textColor,
              fontSize: scaledFont(20),
            },
          ]}
        >
          {title}
        </Text>

        <View style={styles.headerRight}>
          {headerRight}
          <Pressable
            onPress={handleSpeak}
            accessibilityRole="button"
            accessibilityLabel={t.common.speakAloud}
            style={styles.speakBtn}
          >
            <Ionicons name="volume-high" size={22} color={SOPAN_COLORS.tealDark} />
          </Pressable>
        </View>
      </View>

      {scrollable ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {body}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, styles.scrollContent]}>{body}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    overflow: 'hidden',
  },
  watercolorLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  blobTopRight: {
    position: 'absolute',
    top: -90,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: SOPAN_COLORS.watercolorBlobPink,
  },
  blobBottomLeft: {
    position: 'absolute',
    bottom: -100,
    left: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: SOPAN_COLORS.watercolorBlobBeige,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SOPAN_SPACING.md,
    paddingVertical: SOPAN_SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: SOPAN_COLORS.border,
    gap: 10,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  backBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.border,
  },
  headerSpacer: {
    width: 8,
  },
  headerTitle: {
    flex: 1,
    fontWeight: '800',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speakBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.tealLight,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: SOPAN_SPACING.md,
    paddingBottom: SOPAN_SPACING.xxl,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  contentInner: {
    gap: SOPAN_SPACING.md,
  },
  contentInnerFill: {
    flex: 1,
  },
  subtitle: {
    marginBottom: 2,
  },
});
