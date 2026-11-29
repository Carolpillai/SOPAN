import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSopan } from '@/context/SopanContext';
import {
  analyseMessageDeterministically,
  recordSafetyCheckEvent,
  ScamAnalysisResult,
} from '@/services/safety/scamAnalyzer';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function ScamAnalysisScreen() {
  const { t, language, profile, scaledFont } = useSopan();
  const [messageText, setMessageText] = useState('');
  const [result, setResult] = useState<ScamAnalysisResult | null>(null);

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) setMessageText(text);
  };

  const handleAnalyze = async (overrideText?: string) => {
    const target = (overrideText ?? messageText).trim();
    if (!target) return;
    if (overrideText) setMessageText(overrideText);

    const analysis = analyseMessageDeterministically(target, language);
    setResult(analysis);

    if (profile) {
      await recordSafetyCheckEvent(profile.userId, analysis);
    }

    if (profile?.accessibility.voiceOutputEnabled) {
      void speechService.speak(`${analysis.explanation} ${analysis.recommendedAction}`, {
        language,
        rate: profile.accessibility.speechRate,
      });
    }
  };

  const riskTone =
    result?.riskLevel === 'HIGH_RISK'
      ? 'danger'
      : result?.riskLevel === 'NEEDS_ATTENTION'
        ? 'warning'
        : 'safe';

  const riskBadgeText =
    result?.riskLevel === 'HIGH_RISK'
      ? t.safety.riskHigh
      : result?.riskLevel === 'NEEDS_ATTENTION'
        ? t.safety.riskAttention
        : t.safety.riskLow;

  return (
    <SopanScreenContainer title={t.safety.checkMessageBtn} subtitle={t.safety.pastePrompt}>
      <TextInput
        value={messageText}
        onChangeText={setMessageText}
        multiline
        numberOfLines={4}
        placeholder={t.safety.pastePrompt}
        placeholderTextColor={SOPAN_COLORS.textMuted}
        style={[styles.textArea, { fontSize: scaledFont(16) }]}
      />

      <View style={styles.btnRow}>
        <SopanButton
          label={t.safety.pasteFromClipboard}
          variant="secondary"
          icon="clipboard-outline"
          onPress={() => void handlePaste()}
          style={{ flex: 1 }}
        />
        <SopanButton
          label={t.safety.clear}
          variant="outline"
          onPress={() => {
            setMessageText('');
            setResult(null);
          }}
        />
      </View>

      <SopanButton
        label={t.safety.analyzeNow}
        icon="shield-checkmark"
        onPress={() => void handleAnalyze()}
      />

      <SopanButton
        label="Try Example Scam Message"
        variant="outline"
        icon="flask-outline"
        onPress={() =>
          void handleAnalyze(
            'URGENT: Your electricity will be disconnected tonight. Download AnyDesk and share OTP on http://bit.ly/pay-now-kyc'
          )
        }
      />

      {result ? (
        <SopanCard tone={riskTone}>
          <SopanText
            size={19}
            weight="800"
            color={
              result.riskLevel === 'HIGH_RISK'
                ? SOPAN_COLORS.danger
                : result.riskLevel === 'NEEDS_ATTENTION'
                  ? SOPAN_COLORS.warning
                  : SOPAN_COLORS.safe
            }
          >
            {riskBadgeText}
          </SopanText>

          <SopanText size={16} weight="600" style={{ marginTop: 8 }}>
            {result.explanation}
          </SopanText>

          {result.indicators.length > 0 ? (
            <View style={styles.indicatorsList}>
              {result.indicators.map((ind) => (
                <SopanText key={ind} size={14}>
                  • {ind}
                </SopanText>
              ))}
            </View>
          ) : null}

          <SopanText size={15} weight="700" style={{ marginTop: 10 }}>
            {result.recommendedAction}
          </SopanText>

          <SopanText size={13} muted style={{ marginTop: 10 }}>
            {t.safety.disclaimer}
          </SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  textArea: {
    minHeight: 130,
    borderRadius: SOPAN_RADII.lg,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surface,
    padding: SOPAN_SPACING.md,
    textAlignVertical: 'top',
    color: SOPAN_COLORS.navy,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  indicatorsList: {
    marginTop: 8,
    gap: 4,
  },
});
