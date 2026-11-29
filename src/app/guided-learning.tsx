import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { interpolate } from '@/i18n';
import { getWorkflowById, WORKFLOWS } from '@/services/workflow/workflows';
import { WorkflowStateMachine } from '@/services/workflow/stateMachine';
import { pickLocalized, ScreenStateSnapshot, StepGuidancePayload } from '@/services/workflow/types';
import {
  computeAdaptationProfile,
  recordCompletedTaskSession,
} from '@/services/learning/adaptiveEngine';
import { loadAllLearningProgress } from '@/storage/database';
import { speechService } from '@/services/speech/speechService';
import { SopanScreenEngine } from '../../modules/sopan-screen-engine';
import { SessionMode } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function GuidedLearningScreen() {
  const params = useLocalSearchParams<{ workflowId?: string; mode?: string }>();
  const { language, profile, t } = useSopan();

  const workflow = useMemo(
    () => getWorkflowById(params.workflowId ?? '') ?? WORKFLOWS[0]!,
    [params.workflowId]
  );

  const initialMode: SessionMode =
    params.mode === 'help' || params.mode === 'learn'
      ? params.mode
      : profile?.preferredMode ?? 'learn';

  const [mode, setMode] = useState<SessionMode>(initialMode);
  const [payload, setPayload] = useState<StepGuidancePayload | null>(null);
  const [showDemoApp, setShowDemoApp] = useState(true);
  const [savedIndependent, setSavedIndependent] = useState<boolean | null>(null);
  const machineRef = useRef<WorkflowStateMachine | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const progressList = await loadAllLearningProgress();
      const record = progressList.find((p) => p.workflowId === workflow.workflowId);
      const adapt = computeAdaptationProfile(record);

      const machine = new WorkflowStateMachine(workflow, {
        language,
        mode,
        scaffolding: adapt.scaffoldingLevel,
      });
      machineRef.current = machine;
      const initial = machine.start();
      if (active) {
        setPayload(initial);
        if (profile?.accessibility.voiceOutputEnabled) {
          void speechService.speak(initial.instruction, {
            language,
            rate: profile.accessibility.speechRate,
          });
        }
      }
    })();

    const sub = SopanScreenEngine.addScreenStateListener((snapshot) => {
      const m = machineRef.current;
      if (!m) return;
      const updated = m.evaluateScreen(snapshot);
      setPayload(updated);
    });

    return () => {
      active = false;
      sub.remove();
      void speechService.stop();
    };
  }, [workflow.workflowId]);

  useEffect(() => {
    if (!machineRef.current) return;
    machineRef.current.setLanguage(language);
    machineRef.current.setMode(mode);
    setPayload(machineRef.current.buildPayload());
  }, [language, mode]);

  const speakCurrent = (text: string, extra?: string) => {
    if (!profile?.accessibility.voiceOutputEnabled) return;
    const combined = extra ? `${text}. ${extra}` : text;
    void speechService.speak(combined, {
      language,
      rate: profile.accessibility.speechRate,
    });
  };

  const getDemoButtonsForWorkflow = (): { label: string; snapshot: ScreenStateSnapshot }[] => {
    switch (workflow.workflowId) {
      case 'pay_electricity_bill':
        return [
          {
            label: 'Pay Electricity Bill',
            snapshot: {
              packageName: 'com.sopan.demo.electricity',
              screenTitle: 'Bill Details',
              visibleText: ['Bill Details', 'Consumer: 1049281', 'Amount: ₹1,240', 'Proceed to Pay'],
              interactiveElements: ['Proceed to Pay'],
              detectedButtons: ['Proceed to Pay'],
              inputFields: [],
              workflowState: 'BILL_DETAILS',
              confidence: 0.94,
            },
          },
          {
            label: 'Proceed to Pay',
            snapshot: {
              packageName: 'com.sopan.demo.electricity',
              screenTitle: 'Payment Successful',
              visibleText: ['Payment Successful', 'Save Receipt'],
              interactiveElements: ['Save Receipt'],
              detectedButtons: ['Save Receipt'],
              inputFields: [],
              workflowState: 'PAYMENT_RECEIPT',
              confidence: 0.95,
            },
          },
        ];
      case 'find_payment_receipt':
        return [
          {
            label: 'Transaction History',
            snapshot: {
              packageName: 'com.sopan.demo.payments',
              screenTitle: 'Receipt View',
              visibleText: ['Receipt', 'Transaction ID: TXN9921', 'Share Receipt'],
              interactiveElements: ['Share Receipt'],
              detectedButtons: ['Share Receipt'],
              inputFields: [],
              workflowState: 'RECEIPT_VIEW',
              confidence: 0.93,
            },
          },
        ];
      case 'book_appointment':
        return [
          {
            label: 'Book Appointment',
            snapshot: {
              packageName: 'com.sopan.demo.clinic',
              screenTitle: 'Select Time Slot',
              visibleText: ['Morning 10:30 AM', 'Confirm Booking'],
              interactiveElements: ['Confirm Booking'],
              detectedButtons: ['Confirm Booking'],
              inputFields: [],
              workflowState: 'SLOT_SELECTION',
              confidence: 0.92,
            },
          },
          {
            label: 'Confirm Booking',
            snapshot: {
              packageName: 'com.sopan.demo.clinic',
              screenTitle: 'Booking Confirmed',
              visibleText: ['Booking Confirmed', 'Token #14'],
              interactiveElements: [],
              detectedButtons: [],
              inputFields: [],
              workflowState: 'BOOKING_CONFIRMED',
              confidence: 0.95,
            },
          },
        ];
      case 'share_photo_safely':
        return [
          {
            label: 'Open Family Chat',
            snapshot: {
              packageName: 'com.sopan.demo.chat',
              screenTitle: 'Send Photo Preview',
              visibleText: ['Daughter Priya', 'Photo Preview', 'Send'],
              interactiveElements: ['Send'],
              detectedButtons: ['Send'],
              inputFields: [],
              workflowState: 'SEND_PREVIEW',
              confidence: 0.92,
            },
          },
          {
            label: 'Send Photo',
            snapshot: {
              packageName: 'com.sopan.demo.chat',
              screenTitle: 'Sent',
              visibleText: ['Photo Sent'],
              interactiveElements: [],
              detectedButtons: [],
              inputFields: [],
              workflowState: 'SENT_CONFIRMED',
              confidence: 0.95,
            },
          },
        ];
      case 'download_document':
      default:
        return [
          {
            label: 'My Documents',
            snapshot: {
              packageName: 'com.sopan.demo.portal',
              screenTitle: 'Documents List',
              visibleText: ['Documents List', 'Pension Certificate'],
              interactiveElements: ['Pension Certificate'],
              detectedButtons: ['Pension Certificate'],
              inputFields: [],
              workflowState: 'DOCUMENTS_LIST',
              confidence: 0.94,
            },
          },
          {
            label: 'Download PDF',
            snapshot: {
              packageName: 'com.sopan.demo.portal',
              screenTitle: 'Download Complete',
              visibleText: ['Downloaded', 'Open Downloads'],
              interactiveElements: ['Open Downloads'],
              detectedButtons: ['Open Downloads'],
              inputFields: [],
              workflowState: 'DOWNLOAD_COMPLETE',
              confidence: 0.95,
            },
          },
        ];
    }
  };

  const handleConfirmStep = async () => {
    const m = machineRef.current;
    if (!m) return;
    const next = m.confirmStepCompleted();
    setPayload(next);
    speakCurrent(
      next.isCompleted ? next.completionSummary ?? '' : next.instruction,
      !next.isCompleted && mode === 'learn' ? next.whyThisMatters : undefined
    );

    if (next.isCompleted && profile) {
      const saved = await recordCompletedTaskSession({
        sessionId: `ses_${Date.now().toString(36)}`,
        userId: profile.userId,
        workflowId: workflow.workflowId,
        mode,
        status: 'completed',
        startTime: new Date(m.telemetry.startedAtMs).toISOString(),
        completionTime: new Date().toISOString(),
        durationSeconds: m.getElapsedSeconds(),
        instructionsShown: m.telemetry.instructionsShown,
        assistancePrompts: m.telemetry.assistancePrompts,
        mistakesCount: m.telemetry.mistakesCount,
        recoveryAttempts: m.telemetry.recoveryAttempts,
        completedIndependently: false,
      });
      setSavedIndependent(saved.independentCompletions > 0 && m.telemetry.mistakesCount === 0);
    }
  };

  const handleStuck = () => {
    const m = machineRef.current;
    if (!m) return;
    const rec = m.triggerRecovery();
    setPayload(rec);
    if (rec.recoveryMessage) speakCurrent(rec.recoveryMessage);
  };

  const emitControlledDemoState = (snapshot: ScreenStateSnapshot) => {
    SopanScreenEngine.emitDemoScreenState(snapshot);
  };

  if (!payload) return null;

  const taskTitle = pickLocalized(workflow.name, language);

  return (
    <SopanScreenContainer
      title={taskTitle}
      speakText={payload.instruction}
      headerRight={
        <Pressable
          onPress={() => setMode((m) => (m === 'learn' ? 'help' : 'learn'))}
          style={styles.modeChip}
        >
          <SopanText size={13} weight="700" color={SOPAN_COLORS.tealDark}>
            {mode === 'learn' ? t.common.learnMode : t.common.helpMode}
          </SopanText>
        </Pressable>
      }
    >
      {/* Progress Pill */}
      <View style={styles.progressRow}>
        <SopanText size={15} weight="700" color={SOPAN_COLORS.tealDark}>
          {interpolate(t.common.stepOf, {
            current: payload.stepIndex + 1,
            total: payload.totalSteps,
          })}
        </SopanText>
        <SopanText size={13} muted>
          State: {payload.state}
        </SopanText>
      </View>

      {/* Completion View */}
      {payload.isCompleted ? (
        <SopanCard tone="safe">
          <View style={styles.completeHeader}>
            <Ionicons name="checkmark-circle" size={38} color={SOPAN_COLORS.safe} />
            <SopanText size={22} weight="800" color={SOPAN_COLORS.safe}>
              {t.guided.completedTitle}
            </SopanText>
          </View>
          <SopanText size={17} style={{ marginTop: 10 }}>
            {payload.completionSummary}
          </SopanText>
          <SopanText size={15} weight="700" color={SOPAN_COLORS.tealDark} style={{ marginTop: 8 }}>
            {savedIndependent ? t.guided.independentBadge : t.guided.guidedBadge}
          </SopanText>
          <View style={{ marginTop: 16 }}>
            <SopanButton
              label={t.guided.finishAndSave}
              icon="home"
              onPress={() => router.replace('/home')}
            />
          </View>
        </SopanCard>
      ) : (
        <>
          {/* Main Instruction Card */}
          <SopanCard tone="tinted">
            <SopanText size={21} weight="800">
              {payload.instruction}
            </SopanText>

            {mode === 'learn' ? (
              <View style={styles.learnExtras}>
                <SopanText size={14} weight="700" color={SOPAN_COLORS.tealDark}>
                  {t.guided.whyThisMatters}
                </SopanText>
                <SopanText size={15} muted>
                  {payload.whyThisMatters}
                </SopanText>

                {payload.termHelper ? (
                  <View style={styles.termBox}>
                    <SopanText size={14} weight="700">
                      {t.guided.termHelper}: {payload.termHelper.term}
                    </SopanText>
                    <SopanText size={14} muted>
                      {payload.termHelper.meaning}
                    </SopanText>
                  </View>
                ) : null}
              </View>
            ) : null}
          </SopanCard>

          {/* Confidence Clarification Prompt */}
          {payload.needsClarification && payload.clarificationQuestion ? (
            <SopanCard tone="warning">
              <SopanText size={16} weight="700">
                {payload.clarificationQuestion}
              </SopanText>
              <View style={styles.clarifyRow}>
                <SopanButton
                  label={t.guided.clarifyYes}
                  onPress={() => void handleConfirmStep()}
                  style={{ flex: 1 }}
                />
                <SopanButton
                  label={t.guided.clarifyNo}
                  variant="outline"
                  onPress={handleStuck}
                  style={{ flex: 1 }}
                />
              </View>
            </SopanCard>
          ) : null}

          {/* Recovery Guidance */}
          {payload.recoveryMessage ? (
            <SopanCard tone="warning">
              <SopanText size={16} weight="800" color={SOPAN_COLORS.warning}>
                {t.guided.recoveryTitle}
              </SopanText>
              <SopanText size={16} style={{ marginTop: 6 }}>
                {payload.recoveryMessage}
              </SopanText>
            </SopanCard>
          ) : null}

          {/* Primary Action Buttons */}
          <SopanButton
            label={t.guided.iDidThis}
            icon="checkmark-circle"
            onPress={() => void handleConfirmStep()}
          />

          <View style={styles.secondaryRow}>
            <SopanButton
              label={t.guided.iAmStuck}
              variant="warning"
              icon="help-buoy-outline"
              onPress={handleStuck}
              style={{ flex: 1 }}
            />
            <SopanButton
              label={t.guided.askTrustedContact}
              variant="outline"
              icon="people-outline"
              onPress={() => router.push('/trusted-contacts')}
            />
          </View>

          {/* Controlled Demo App Simulator for Screen Understanding Validation */}
          <SopanCard>
            <Pressable
              onPress={() => setShowDemoApp((v) => !v)}
              style={styles.demoHeader}
            >
              <SopanText size={16} weight="800">
                {t.guided.demoAppTitle}
              </SopanText>
              <Ionicons
                name={showDemoApp ? 'chevron-up' : 'chevron-down'}
                size={22}
                color={SOPAN_COLORS.navy}
              />
            </Pressable>
            {showDemoApp ? (
              <View style={styles.demoBody}>
                <SopanText size={14} muted>
                  {t.guided.demoAppHint}
                </SopanText>
                <View style={styles.demoBtnGrid}>
                  {getDemoButtonsForWorkflow().map((btn) => (
                    <SopanButton
                      key={btn.label}
                      label={btn.label}
                      variant="secondary"
                      onPress={() => emitControlledDemoState(btn.snapshot)}
                    />
                  ))}
                  <SopanButton
                    label="Simulate Wrong Screen"
                    variant="outline"
                    onPress={() =>
                      emitControlledDemoState({
                        packageName: 'com.sopan.demo.unknown',
                        screenTitle: 'Settings',
                        visibleText: ['Display', 'Battery'],
                        interactiveElements: ['Display'],
                        detectedButtons: ['Display'],
                        inputFields: [],
                        workflowState: 'UNKNOWN_SETTINGS',
                        confidence: 0.88,
                      })
                    }
                  />
                </View>
              </View>
            ) : null}
          </SopanCard>
        </>
      )}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: SOPAN_RADII.pill,
    backgroundColor: SOPAN_COLORS.tealLight,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  learnExtras: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: SOPAN_COLORS.border,
    gap: 4,
  },
  termBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: SOPAN_RADII.sm,
    backgroundColor: SOPAN_COLORS.surface,
  },
  clarifyRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  completeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  demoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  demoBody: {
    marginTop: 10,
    gap: 10,
  },
  demoBtnGrid: {
    gap: 8,
  },
});
