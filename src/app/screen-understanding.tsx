import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenEngine, SopanEngineStatus } from '../../modules/sopan-screen-engine';
import { ScreenStateSnapshot } from '@/services/workflow/types';
import { interpretScreenWithAI } from '@/services/ai/orchestrator';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_SPACING } from '@/theme/tokens';

export default function ScreenUnderstandingScreen() {
  const { t, language, profile } = useSopan();
  const [status, setStatus] = useState<SopanEngineStatus | null>(null);
  const [snapshot, setSnapshot] = useState<ScreenStateSnapshot | null>(null);
  const [interpretation, setInterpretation] = useState<{
    summary: string;
    suggestedNextAction: string;
  } | null>(null);
  const [screenshotNote, setScreenshotNote] = useState<string | null>(null);

  const refreshStatus = async () => {
    const s = await SopanScreenEngine.getStatus();
    setStatus(s);
    const current = await SopanScreenEngine.getCurrentScreenState();
    if (current) {
      setSnapshot(current);
    }
  };

  useEffect(() => {
    void refreshStatus();
    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshStatus();
      }
    });
    const sub = SopanScreenEngine.addScreenStateListener(async (nextSnap) => {
      setSnapshot(nextSnap);
      const ai = await interpretScreenWithAI(nextSnap, language);
      setInterpretation({ summary: ai.summary, suggestedNextAction: ai.suggestedNextAction });
      if (profile?.accessibility.voiceOutputEnabled) {
        void speechService.speak(`${ai.summary} ${ai.suggestedNextAction}`, {
          language,
          rate: profile.accessibility.speechRate,
        });
      }
    });
    return () => {
      appSub.remove();
      sub.remove();
    };
  }, [language]);

  const handleToggleGuidance = async () => {
    if (status?.isObserving) {
      await SopanScreenEngine.stopGuidance();
    } else {
      await SopanScreenEngine.startGuidance();
    }
    await refreshStatus();
  };

  const handleTriggerDemoScreen = () => {
    SopanScreenEngine.emitDemoScreenState({
      packageName: 'com.sopan.demo.electricity',
      screenTitle: 'Electricity Bill Details',
      visibleText: ['Consumer: Ramesh Kulkarni', 'Amount: ₹1,240', 'Due: 05 Dec'],
      interactiveElements: ['Proceed to Pay', 'Download Bill PDF'],
      detectedButtons: ['Proceed to Pay', 'Download Bill PDF'],
      inputFields: [],
      workflowState: 'BILL_DETAILS',
      confidence: 0.92,
    });
  };

  const handleTriggerSensitiveDemo = () => {
    SopanScreenEngine.emitDemoScreenState({
      packageName: 'com.sbi.lotusintouch',
      screenTitle: 'Bank Login',
      visibleText: ['Enter MPIN'],
      interactiveElements: [],
      detectedButtons: [],
      inputFields: [],
      workflowState: 'LOGIN',
      confidence: 0.99,
    });
  };

  const handlePickScreenshot = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setScreenshotNote('Gallery permission was not granted.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setScreenshotNote(
        'Screenshot selected locally. Only non-banking screenshots should be shared; OCR runs on-device in Android Development Builds.'
      );
    }
  };

  return (
    <SopanScreenContainer
      title={t.screenUnderstanding.title}
      subtitle={t.screenUnderstanding.subtitle}
      speakText={t.screenUnderstanding.subtitle}
    >
      {/* Safety Guarantee Card */}
      <SopanCard tone="safe">
        <View style={styles.row}>
          <Ionicons name="shield-checkmark" size={24} color={SOPAN_COLORS.safe} />
          <SopanText size={14} weight="600" style={{ flex: 1 }}>
            {t.screenUnderstanding.safetyRuleNote}
          </SopanText>
        </View>
      </SopanCard>

      {/* Engine Status */}
      <SopanCard>
        <SopanText size={16} weight="700">
          Android Accessibility Engine:{' '}
          {status?.nativeModuleAvailable
            ? status.accessibilityEnabled
              ? t.common.verified
              : t.screenUnderstanding.permissionNeeded
            : 'Demo / Cross-Platform Mode'}
        </SopanText>
        <View style={styles.btnStack}>
          {!status?.accessibilityEnabled ? (
            <SopanButton
              label={t.screenUnderstanding.enableAccess}
              variant="secondary"
              icon="settings-outline"
              onPress={() => router.push('/permissions')}
            />
          ) : null}

          <SopanButton
            label={
              status?.isObserving
                ? t.screenUnderstanding.stopObserving
                : t.screenUnderstanding.startObserving
            }
            icon={status?.isObserving ? 'stop-circle' : 'eye-outline'}
            variant={status?.isObserving ? 'danger' : 'primary'}
            onPress={() => void handleToggleGuidance()}
          />
        </View>
      </SopanCard>

      {/* Live Detected Screen State */}
      {snapshot ? (
        <SopanCard tone={snapshot.isSensitiveScreen ? 'danger' : 'tinted'}>
          {snapshot.isSensitiveScreen ? (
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
                {t.screenUnderstanding.detectedApp}: {snapshot.screenTitle}
              </SopanText>
              <SopanText size={14} muted>
                {t.screenUnderstanding.detectedState}: {snapshot.workflowState} •{' '}
                {t.screenUnderstanding.confidenceLabel}: {Math.round(snapshot.confidence * 100)}%
              </SopanText>
              {snapshot.detectedButtons.length > 0 ? (
                <SopanText size={15} style={{ marginTop: 8 }}>
                  {t.screenUnderstanding.visibleButtons}: {snapshot.detectedButtons.join(', ')}
                </SopanText>
              ) : null}
              {interpretation ? (
                <View style={styles.interpretBox}>
                  <SopanText size={16} weight="700">
                    {interpretation.summary}
                  </SopanText>
                  <SopanText size={16} weight="800" color={SOPAN_COLORS.tealDark}>
                    {t.screenUnderstanding.nextSuggestion}: {interpretation.suggestedNextAction}
                  </SopanText>
                </View>
              ) : null}
            </>
          )}
        </SopanCard>
      ) : null}

      {/* Controlled Demo & Screenshot Fallback */}
      <SopanButton
        label={t.screenUnderstanding.demoModeBtn}
        variant="secondary"
        icon="flask-outline"
        onPress={handleTriggerDemoScreen}
      />
      <SopanButton
        label="Test Banking Screen Protection"
        variant="outline"
        icon="lock-closed-outline"
        onPress={handleTriggerSensitiveDemo}
      />
      <SopanButton
        label={t.screenUnderstanding.screenshotFallbackBtn}
        variant="outline"
        icon="image-outline"
        onPress={() => void handlePickScreenshot()}
      />

      {screenshotNote ? (
        <SopanCard>
          <SopanText size={14}>{screenshotNote}</SopanText>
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
