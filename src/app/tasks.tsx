import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { interpolate } from '@/i18n';
import { WORKFLOWS } from '@/services/workflow/workflows';
import { pickLocalized } from '@/services/workflow/types';
import { loadAllLearningProgress } from '@/storage/database';
import { computeAdaptationProfile } from '@/services/learning/adaptiveEngine';
import { LearningProgressRecord } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS, SOPAN_SPACING } from '@/theme/tokens';

export default function TaskSelectionScreen() {
  const { t, language } = useSopan();
  const [progressMap, setProgressMap] = useState<Map<string, LearningProgressRecord>>(new Map());

  useEffect(() => {
    void (async () => {
      const records = await loadAllLearningProgress();
      const map = new Map<string, LearningProgressRecord>();
      records.forEach((r) => map.set(r.workflowId, r));
      setProgressMap(map);
    })();
  }, []);

  return (
    <SopanScreenContainer title={t.tasks.title} subtitle={t.tasks.subtitle}>
      {WORKFLOWS.map((wf) => {
        const record = progressMap.get(wf.workflowId);
        const adapt = computeAdaptationProfile(record);
        const name = pickLocalized(wf.name, language);
        const desc = pickLocalized(wf.description, language);

        return (
          <SopanCard key={wf.workflowId}>
            <View style={styles.cardHeader}>
              <SopanText size={20} weight="800" style={{ flex: 1 }}>
                {name}
              </SopanText>
              <SopanText size={13} weight="700" color={SOPAN_COLORS.tealDark}>
                {interpolate(t.tasks.estimatedMinutes, { min: wf.estimatedMinutes })}
              </SopanText>
            </View>

            <SopanText size={15} muted style={styles.desc}>
              {desc}
            </SopanText>

            <SopanText size={13} weight="600" color={SOPAN_COLORS.teal}>
              {interpolate(t.tasks.stepsCount, { count: wf.steps.length })}
              {adapt.isIndependent ? ` • ${t.guided.independentBadge}` : ''}
            </SopanText>

            <View style={styles.btnRow}>
              <SopanButton
                label={t.tasks.startLearning}
                icon="school-outline"
                onPress={() =>
                  router.push({
                    pathname: '/guided-learning',
                    params: { workflowId: wf.workflowId, mode: 'learn' },
                  })
                }
                style={{ flex: 1 }}
              />
              <SopanButton
                label={t.tasks.startHelp}
                variant="secondary"
                icon="flash-outline"
                onPress={() =>
                  router.push({
                    pathname: '/guided-learning',
                    params: { workflowId: wf.workflowId, mode: 'help' },
                  })
                }
              />
            </View>
          </SopanCard>
        );
      })}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  desc: {
    marginTop: 6,
    marginBottom: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
});
