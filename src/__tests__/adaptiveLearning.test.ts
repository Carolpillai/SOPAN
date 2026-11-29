import {
  computeAdaptationProfile,
  isSessionIndependent,
  recordCompletedTaskSession,
} from '@/services/learning/adaptiveEngine';

describe('Adaptive Learning Engine', () => {
  it('reduces scaffolding as user demonstrates independent mastery', async () => {
    const initial = computeAdaptationProfile(null);
    expect(initial.scaffoldingLevel).toBe('detailed');
    expect(initial.isIndependent).toBe(false);

    // First attempt with mistakes -> not independent
    const first = await recordCompletedTaskSession({
      sessionId: 's1',
      userId: 'u1',
      workflowId: 'download_document',
      mode: 'learn',
      status: 'completed',
      startTime: new Date().toISOString(),
      durationSeconds: 300,
      instructionsShown: 4,
      assistancePrompts: 2,
      mistakesCount: 2,
      recoveryAttempts: 2,
      completedIndependently: false,
    });
    expect(first.independentCompletions).toBe(0);
    expect(computeAdaptationProfile(first).scaffoldingLevel).toBe('concise');

    // Second & third attempts with 0 mistakes and <=1 prompt -> independent mastery
    await recordCompletedTaskSession({
      sessionId: 's2',
      userId: 'u1',
      workflowId: 'download_document',
      mode: 'learn',
      status: 'completed',
      startTime: new Date().toISOString(),
      durationSeconds: 180,
      instructionsShown: 4,
      assistancePrompts: 0,
      mistakesCount: 0,
      recoveryAttempts: 0,
      completedIndependently: true,
    });
    const third = await recordCompletedTaskSession({
      sessionId: 's3',
      userId: 'u1',
      workflowId: 'download_document',
      mode: 'learn',
      status: 'completed',
      startTime: new Date().toISOString(),
      durationSeconds: 120,
      instructionsShown: 4,
      assistancePrompts: 0,
      mistakesCount: 0,
      recoveryAttempts: 0,
      completedIndependently: true,
    });

    expect(third.independentCompletions).toBe(2);
    expect(computeAdaptationProfile(third).scaffoldingLevel).toBe('minimal');
  });

  it('separates guided completion from independent completion', () => {
    expect(
      isSessionIndependent({ status: 'completed', mistakesCount: 1, assistancePrompts: 0 })
    ).toBe(false);
    expect(
      isSessionIndependent({ status: 'completed', mistakesCount: 0, assistancePrompts: 3 })
    ).toBe(false);
    expect(
      isSessionIndependent({ status: 'completed', mistakesCount: 0, assistancePrompts: 1 })
    ).toBe(true);
  });
});
