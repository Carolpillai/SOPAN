import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { speechService } from '@/services/speech/speechService';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function AccessibilityScreen() {
  const { profile, updateAccessibility, t, language } = useSopan();
  const acc = profile?.accessibility;

  return (
    <SopanScreenContainer title={t.settings.accessibilityTitle}>
      <SopanCard>
        <SopanText size={17} weight="700" style={styles.cardHeading}>
          {t.settings.fontSizeLabel}
        </SopanText>
        <View style={styles.rowWrap}>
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
                <SopanText size={15} weight="700" color={active ? '#FFFFFF' : SOPAN_COLORS.navy}>
                  {item.label}
                </SopanText>
              </Pressable>
            );
          })}
        </View>
      </SopanCard>

      <SopanCard>
        <View style={styles.toggleRow}>
          <SopanText size={17} weight="600" style={styles.toggleLabel}>
            {t.settings.highContrast}
          </SopanText>
          <Switch
            value={acc?.highContrast ?? false}
            onValueChange={(val) => void updateAccessibility({ highContrast: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <SopanText size={17} weight="600" style={styles.toggleLabel}>
            {t.settings.reducedMotion}
          </SopanText>
          <Switch
            value={acc?.reducedMotion ?? false}
            onValueChange={(val) => void updateAccessibility({ reducedMotion: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <SopanText size={17} weight="600" style={styles.toggleLabel}>
            {t.settings.voiceOutput}
          </SopanText>
          <Switch
            value={acc?.voiceOutputEnabled ?? true}
            onValueChange={(val) => void updateAccessibility({ voiceOutputEnabled: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>
      </SopanCard>

      <SopanCard>
        <SopanText size={17} weight="700" style={styles.cardHeading}>
          {t.settings.speechRateLabel}
        </SopanText>
        <View style={styles.rowWrap}>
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
                  void speechService.speak(t.tagline, { language, rate: opt.rate });
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <SopanText size={15} weight="700" color={active ? '#FFFFFF' : SOPAN_COLORS.navy}>
                  {opt.label}
                </SopanText>
              </Pressable>
            );
          })}
        </View>
      </SopanCard>

      <SopanButton
        label={t.common.speakAloud}
        variant="secondary"
        icon="volume-high"
        onPress={() =>
          void speechService.speak(`${t.appName}. ${t.tagline}`, {
            language,
            rate: acc?.speechRate ?? 0.9,
          })
        }
      />
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  cardHeading: {
    marginBottom: 10,
  },
  rowWrap: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 16,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: SOPAN_COLORS.teal,
    borderColor: SOPAN_COLORS.tealDark,
  },
  toggleRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleLabel: {
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: SOPAN_COLORS.border,
    marginVertical: 8,
  },
});
