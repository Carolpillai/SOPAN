import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { interpolate } from '@/i18n';
import { loadAllLearningProgress, loadSafetyEvents } from '@/storage/database';
import { getWorkflowById } from '@/services/workflow/workflows';
import { pickLocalized } from '@/services/workflow/types';
import { computeAdaptationProfile } from '@/services/learning/adaptiveEngine';
import { LearningProgressRecord } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function LearningProgressScreen() {
  const { t, language } = useSopan();
  const [records, setRecords] = useState<LearningProgressRecord[]>([]);
  const [safetyCount, setSafetyCount] = useState(0);

  useEffect(() => {
    void (async () => {
      const [prog, saf] = await Promise.all([
        loadAllLearningProgress(),
        loadSafetyEvents(50),
      ]);
      setRecords(prog);
      setSafetyCount(saf.length);
    })();
  }, []);

  const totals = records.reduce(
    (acc, r) => ({
      attempts: acc.attempts + r.attempts,
      completed: acc.completed + r.successfulAttempts,
      independent: acc.independent + r.independentCompletions,
    }),
    { attempts: 0, completed: 0, independent: 0 }
  );

  const encouragement =
    totals.independent === 0
      ? t.progress.encouragementZero
      : interpolate(t.progress.encouragementGrowing, { count: totals.independent });

  return (
    <SopanScreenContainer title={t.progress.title} subtitle={t.progress.subtitle}>
      <SopanCard tone="tinted">
        <SopanText size={17} weight="700">
          {encouragement}
        </SopanText>
      </SopanCard>

      <View style={styles.grid}>
        <SopanCard style={styles.metricCard}>
          <SopanText size={28} weight="800" color={SOPAN_COLORS.tealDark}>
            {totals.attempts}
          </SopanText>
          <SopanText size={14} muted>
            {t.progress.tasksAttempted}
          </SopanText>
        </SopanCard>
        <SopanCard style={styles.metricCard}>
          <SopanText size={28} weight="800" color={SOPAN_COLORS.tealDark}>
            {totals.completed}
          </SopanText>
          <SopanText size={14} muted>
            {t.progress.tasksCompleted}
          </SopanText>
        </SopanCard>
        <SopanCard style={styles.metricCard}>
          <SopanText size={28} weight="800" color={SOPAN_COLORS.safe}>
            {totals.independent}
          </SopanText>
          <SopanText size={14} muted>
            {t.progress.independentDone}
          </SopanText>
        </SopanCard>
        <SopanCard style={styles.metricCard}>
          <SopanText size={28} weight="800" color={SOPAN_COLORS.navy}>
            {safetyCount}
          </SopanText>
          <SopanText size={14} muted>
            {t.progress.safetyLessons}
          </SopanText>
        </SopanCard>
      </View>

      <SopanText size={19} weight="800">
        {t.progress.skillsLearned}
      </SopanText>

      {records.length === 0 ? (
        <SopanCard>
          <SopanText size={15} muted>
            {t.progress.encouragementZero}
          </SopanText>
          <View style={{ marginTop: 12 }}>
            <SopanButton
              label={t.tasks.startLearning}
              icon="school-outline"
              onPress={() => router.push('/tasks')}
            />
          </View>
        </SopanCard>
      ) : (
        records.map((rec) => {
          const wf = getWorkflowById(rec.workflowId);
          const adapt = computeAdaptationProfile(rec);
          const title = wf ? pickLocalized(wf.name, language) : rec.workflowId;

          return (
            <SopanCard key={rec.workflowId}>
              <SopanText size={17} weight="800">
                {title}
              </SopanText>
              <SopanText size={14} muted>
                Attempts: {rec.attempts} • Independent: {rec.independentCompletions} • Avg time:{' '}
                {rec.averageCompletionTimeSec}s
              </SopanText>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${adapt.masteryScore}%` }]} />
              </View>
              <SopanText size={13} color={SOPAN_COLORS.tealDark}>
                {adapt.reason}
              </SopanText>
            </SopanCard>
          );
        })
      )}

      <SopanButton
        label={t.progress.researchModeLink}
        variant="outline"
        icon="analytics-outline"
        onPress={() => router.push('/research')}
      />
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SOPAN_SPACING.sm,
  },
  metricCard: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: 16,
  },
  barTrack: {
    height: 10,
    borderRadius: SOPAN_RADII.pill,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
    marginVertical: 8,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: SOPAN_COLORS.teal,
  },
});
