import React, { useEffect, useState } from 'react';
import { Share, StyleSheet, Switch, View } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import {
  exportAnonymisedResearchJson,
  recordConsentedResearchTrial,
  SIMULATED_AAVISHKAR_TRIALS,
  summarizeByCondition,
} from '@/services/research/researchService';
import { loadResearchTrials } from '@/storage/database';
import { ResearchTrialRecord } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS } from '@/theme/tokens';

export default function ResearchEvaluationScreen() {
  const { profile, updateConsent } = useSopan();
  const [trials, setTrials] = useState<ResearchTrialRecord[]>([]);
  const [useSimulatedDemo, setUseSimulatedDemo] = useState(true);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const refresh = async () => {
    const stored = await loadResearchTrials();
    setTrials(stored);
  };

  useEffect(() => {
    void refresh();
  }, []);

  const activeDataset =
    trials.length > 0 ? trials : useSimulatedDemo ? SIMULATED_AAVISHKAR_TRIALS : [];
  const summaries = summarizeByCondition(activeDataset);
  const hasConsent = profile?.consentResearch ?? false;

  const handleExport = async () => {
    if (!hasConsent) {
      setStatusNote('Please enable Research Participation Consent before exporting anonymised data.');
      return;
    }
    const json = await exportAnonymisedResearchJson(hasConsent, useSimulatedDemo);
    if (json) {
      await Share.share({ message: json, title: 'SOPAN Aavishkar Research Export' });
    }
  };

  const handleLogSampleTrial = async () => {
    if (!hasConsent) {
      setStatusNote('Enable Research Consent first to record a participant trial.');
      return;
    }
    await recordConsentedResearchTrial(true, {
      participantAnonId: `P-${Math.floor(100 + Math.random() * 900)}`,
      condition: 'C_SOPAN_ADAPTIVE',
      workflowId: 'download_document',
      completed: true,
      independentCompletion: true,
      completionTimeSec: 210,
      errorCount: 0,
      assistancePrompts: 1,
      retentionScore: 5,
      confidenceScore: 5,
      satisfactionScore: 5,
    });
    setStatusNote('Recorded new anonymised SOPAN adaptive trial.');
    await refresh();
  };

  return (
    <SopanScreenContainer
      title="Aavishkar Research Evaluation"
      subtitle="University of Mumbai — Comparative Digital Independence Study"
    >
      <SopanCard tone="warning">
        <SopanText size={14} weight="700" color={SOPAN_COLORS.warning}>
          {trials.length === 0 && useSimulatedDemo
            ? 'DEMONSTRATION MODE: Showing clearly labelled simulated participant data because no live trials are recorded yet.'
            : `Showing ${trials.length} recorded participant trial(s).`}
        </SopanText>
      </SopanCard>

      <SopanCard>
        <View style={styles.toggleRow}>
          <SopanText size={15} weight="700" style={{ flex: 1 }}>
            Participant Research Consent
          </SopanText>
          <Switch
            value={hasConsent}
            onValueChange={(val) => void updateConsent({ consentResearch: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>
        <View style={styles.toggleRow}>
          <SopanText size={15} weight="700" style={{ flex: 1 }}>
            Show Simulated Demo Data
          </SopanText>
          <Switch
            value={useSimulatedDemo}
            onValueChange={setUseSimulatedDemo}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>
      </SopanCard>

      {summaries.map((s) => (
        <SopanCard key={s.condition}>
          <SopanText size={16} weight="800" color={SOPAN_COLORS.tealDark}>
            {s.label}
          </SopanText>
          <SopanText size={14} muted style={{ marginTop: 4 }}>
            Trials: {s.sampleSize} • Completion: {s.completionRatePct}% • Independent:{' '}
            {s.independentRatePct}%
          </SopanText>
          <SopanText size={14} style={{ marginTop: 2 }}>
            Avg Time: {s.avgCompletionTimeSec}s • Avg Errors: {s.avgErrors} • Avg Prompts:{' '}
            {s.avgPrompts} • Confidence: {s.avgConfidence}/5
          </SopanText>
        </SopanCard>
      ))}

      <SopanButton
        label="Record Consented Adaptive Trial"
        variant="secondary"
        icon="add-circle-outline"
        onPress={() => void handleLogSampleTrial()}
      />

      <SopanButton
        label="Export Anonymised Research JSON"
        icon="share-outline"
        onPress={() => void handleExport()}
      />

      {statusNote ? (
        <SopanCard tone="tinted">
          <SopanText size={14} weight="700">
            {statusNote}
          </SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
});
