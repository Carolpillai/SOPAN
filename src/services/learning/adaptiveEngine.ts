import { LearningProgressRecord, TaskSession } from '@/types/domain';
import { ScaffoldingLevel } from '@/services/workflow/types';
import { loadAllLearningProgress, saveLearningProgress, saveTaskSession } from '@/storage/database';

export interface AdaptationProfile {
  scaffoldingLevel: ScaffoldingLevel;
  masteryScore: number; // 0 to 100
  isIndependent: boolean;
  reason: string;
}

/**
 * Transparent rule-based adaptive learning algorithm.
 * Gradually reduces scaffolding as the user demonstrates fewer mistakes,
 * fewer assistance prompts, and faster completion across attempts.
 * Explicitly separates guided completion from independent completion.
 */
export function computeAdaptationProfile(
  progress?: LearningProgressRecord | null
): AdaptationProfile {
  if (!progress || progress.attempts === 0) {
    return {
      scaffoldingLevel: 'detailed',
      masteryScore: 0,
      isIndependent: false,
      reason: 'First attempt — providing full step-by-step explanations and terminology help.',
    };
  }

  const independentRatio =
    progress.successfulAttempts > 0
      ? progress.independentCompletions / progress.successfulAttempts
      : 0;

  // High mastery: 2+ independent completions and low mistakes/prompts
  if (
    progress.independentCompletions >= 2 &&
    progress.averageMistakes <= 0.75 &&
    progress.averagePrompts <= 1
  ) {
    return {
      scaffoldingLevel: 'minimal',
      masteryScore: Math.min(100, Math.round(75 + independentRatio * 25)),
      isIndependent: true,
      reason: 'Demonstrated independent mastery — showing concise cues only.',
    };
  }

  // Growing familiarity: at least 1 successful completion with moderate prompts
  if (progress.successfulAttempts >= 1 && progress.averageMistakes <= 2) {
    return {
      scaffoldingLevel: 'concise',
      masteryScore: Math.min(74, Math.round(40 + progress.successfulAttempts * 12)),
      isIndependent: progress.independentCompletions > 0,
      reason: 'Growing familiarity — reducing extra explanation while keeping key steps clear.',
    };
  }

  return {
    scaffoldingLevel: 'detailed',
    masteryScore: Math.min(39, progress.successfulAttempts * 15),
    isIndependent: false,
    reason: 'Reinforcing fundamentals with detailed guidance and recovery tips.',
  };
}

/**
 * Determines whether a completed session qualifies as an "independent completion".
 * A session is independent only if completed without mistakes and with <= 1 assistance prompt
 * in Learn or Help mode.
 */
export function isSessionIndependent(session: Pick<TaskSession, 'status' | 'mistakesCount' | 'assistancePrompts'>): boolean {
  return (
    session.status === 'completed' &&
    session.mistakesCount === 0 &&
    session.assistancePrompts <= 1
  );
}

export async function recordCompletedTaskSession(session: TaskSession): Promise<LearningProgressRecord> {
  const normalized: TaskSession = {
    ...session,
    completedIndependently: isSessionIndependent(session),
  };
  await saveTaskSession(normalized);

  const all = await loadAllLearningProgress();
  const existing = all.find((p) => p.workflowId === normalized.workflowId);

  const prevAttempts = existing?.attempts ?? 0;
  const newAttempts = prevAttempts + 1;
  const newSuccess =
    (existing?.successfulAttempts ?? 0) + (normalized.status === 'completed' ? 1 : 0);
  const newIndependent =
    (existing?.independentCompletions ?? 0) + (normalized.completedIndependently ? 1 : 0);

  const avgTime = Math.round(
    ((existing?.averageCompletionTimeSec ?? 0) * prevAttempts + normalized.durationSeconds) /
      newAttempts
  );
  const avgPrompts = Number(
    (
      ((existing?.averagePrompts ?? 0) * prevAttempts + normalized.assistancePrompts) /
      newAttempts
    ).toFixed(2)
  );
  const avgMistakes = Number(
    (
      ((existing?.averageMistakes ?? 0) * prevAttempts + normalized.mistakesCount) /
      newAttempts
    ).toFixed(2)
  );

  const commonErrors = [...(existing?.commonErrors ?? [])];
  if (normalized.mistakesCount > 0 && !commonErrors.includes('navigation_recovery_needed')) {
    commonErrors.push('navigation_recovery_needed');
  }

  const updated: LearningProgressRecord = {
    userId: normalized.userId,
    workflowId: normalized.workflowId,
    attempts: newAttempts,
    successfulAttempts: newSuccess,
    independentCompletions: newIndependent,
    averageCompletionTimeSec: avgTime,
    averagePrompts: avgPrompts,
    averageMistakes: avgMistakes,
    commonErrors,
    lastPracticedAt: new Date().toISOString(),
  };

  await saveLearningProgress(updated);
  return updated;
}
