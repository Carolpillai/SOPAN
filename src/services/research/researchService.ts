import { loadResearchTrials, saveResearchTrial } from '@/storage/database';
import { ResearchCondition, ResearchTrialRecord } from '@/types/domain';

export interface ConditionSummary {
  condition: ResearchCondition;
  label: string;
  sampleSize: number;
  completionRatePct: number;
  independentRatePct: number;
  avgCompletionTimeSec: number;
  avgErrors: number;
  avgPrompts: number;
  avgConfidence: number;
}

/**
 * Clearly labelled simulated demonstration dataset for Aavishkar Research Convention
 * when live participant trials have not yet been collected.
 */
export const SIMULATED_AAVISHKAR_TRIALS: ResearchTrialRecord[] = [
  {
    trialId: 'sim_a1',
    participantAnonId: 'SIM-P01',
    condition: 'A_CONVENTIONAL',
    workflowId: 'download_document',
    completed: false,
    independentCompletion: false,
    completionTimeSec: 540,
    errorCount: 5,
    assistancePrompts: 6,
    retentionScore: 2,
    confidenceScore: 2,
    satisfactionScore: 2,
    isSimulated: true,
    recordedAt: '2026-11-01T10:00:00.000Z',
  },
  {
    trialId: 'sim_b1',
    participantAnonId: 'SIM-P02',
    condition: 'B_FIXED_TUTORIAL',
    workflowId: 'download_document',
    completed: true,
    independentCompletion: false,
    completionTimeSec: 410,
    errorCount: 3,
    assistancePrompts: 4,
    retentionScore: 3,
    confidenceScore: 3,
    satisfactionScore: 3,
    isSimulated: true,
    recordedAt: '2026-11-01T11:00:00.000Z',
  },
  {
    trialId: 'sim_c1',
    participantAnonId: 'SIM-P03',
    condition: 'C_SOPAN_ADAPTIVE',
    workflowId: 'download_document',
    completed: true,
    independentCompletion: true,
    completionTimeSec: 235,
    errorCount: 0,
    assistancePrompts: 1,
    retentionScore: 5,
    confidenceScore: 5,
    satisfactionScore: 5,
    isSimulated: true,
    recordedAt: '2026-11-01T12:00:00.000Z',
  },
];

const CONDITION_LABELS: Record<ResearchCondition, string> = {
  A_CONVENTIONAL: 'A. Conventional Written Instructions',
  B_FIXED_TUTORIAL: 'B. Fixed Tutorial Guidance',
  C_SOPAN_ADAPTIVE: 'C. SOPAN Adaptive Guidance',
};

export function summarizeByCondition(trials: ResearchTrialRecord[]): ConditionSummary[] {
  const conditions: ResearchCondition[] = [
    'A_CONVENTIONAL',
    'B_FIXED_TUTORIAL',
    'C_SOPAN_ADAPTIVE',
  ];

  return conditions.map((condition) => {
    const group = trials.filter((t) => t.condition === condition);
    const n = group.length;
    if (n === 0) {
      return {
        condition,
        label: CONDITION_LABELS[condition],
        sampleSize: 0,
        completionRatePct: 0,
        independentRatePct: 0,
        avgCompletionTimeSec: 0,
        avgErrors: 0,
        avgPrompts: 0,
        avgConfidence: 0,
      };
    }

    const completedCount = group.filter((g) => g.completed).length;
    const independentCount = group.filter((g) => g.independentCompletion).length;
    const sum = (fn: (r: ResearchTrialRecord) => number) =>
      group.reduce((acc, item) => acc + fn(item), 0);

    return {
      condition,
      label: CONDITION_LABELS[condition],
      sampleSize: n,
      completionRatePct: Math.round((completedCount / n) * 100),
      independentRatePct: Math.round((independentCount / n) * 100),
      avgCompletionTimeSec: Math.round(sum((r) => r.completionTimeSec) / n),
      avgErrors: Number((sum((r) => r.errorCount) / n).toFixed(1)),
      avgPrompts: Number((sum((r) => r.assistancePrompts) / n).toFixed(1)),
      avgConfidence: Number((sum((r) => r.confidenceScore) / n).toFixed(1)),
    };
  });
}

export async function recordConsentedResearchTrial(
  hasConsent: boolean,
  trial: Omit<ResearchTrialRecord, 'trialId' | 'recordedAt' | 'isSimulated'>
): Promise<ResearchTrialRecord | null> {
  if (!hasConsent) return null;

  const record: ResearchTrialRecord = {
    ...trial,
    trialId: `trl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    isSimulated: false,
    recordedAt: new Date().toISOString(),
  };
  await saveResearchTrial(record);
  return record;
}

export async function exportAnonymisedResearchJson(
  hasConsent: boolean,
  includeSimulatedFallback: boolean
): Promise<string | null> {
  if (!hasConsent) return null;
  const realTrials = await loadResearchTrials();
  const payload =
    realTrials.length > 0
      ? realTrials
      : includeSimulatedFallback
        ? SIMULATED_AAVISHKAR_TRIALS
        : [];

  return JSON.stringify(
    {
      study: 'SOPAN — University of Mumbai Aavishkar Research Evaluation',
      exportedAt: new Date().toISOString(),
      containsSimulatedDemoData: realTrials.length === 0 && includeSimulatedFallback,
      totalTrials: payload.length,
      summaries: summarizeByCondition(payload),
      trials: payload,
    },
    null,
    2
  );
}
