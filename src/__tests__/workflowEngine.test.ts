import { WorkflowStateMachine } from '@/services/workflow/stateMachine';
import { getWorkflowById } from '@/services/workflow/workflows';

describe('WorkflowStateMachine', () => {
  it('progresses through download_document in Marathi and verifies completion', () => {
    const wf = getWorkflowById('download_document')!;
    const machine = new WorkflowStateMachine(wf, {
      language: 'mr',
      mode: 'learn',
      scaffolding: 'detailed',
    });

    const step1 = machine.start();
    expect(step1.state).toBe('INSTRUCTION_PRESENTED');
    expect(step1.instruction).toContain('My Documents');

    // Simulate low-confidence screen -> must ask for clarification
    const uncertain = machine.evaluateScreen({
      packageName: 'com.sopan.demo.portal',
      screenTitle: 'Portal',
      visibleText: ['Menu'],
      interactiveElements: [],
      detectedButtons: [],
      inputFields: [],
      workflowState: 'UNKNOWN',
      confidence: 0.45,
    });
    expect(uncertain.needsClarification).toBe(true);

    // Simulate unexpected screen -> ERROR_DETECTED -> RECOVERY
    const wrong = machine.evaluateScreen({
      packageName: 'com.android.settings',
      screenTitle: 'Battery Settings',
      visibleText: ['Battery', 'Display'],
      interactiveElements: ['Battery'],
      detectedButtons: ['Battery'],
      inputFields: [],
      workflowState: 'WRONG_SCREEN',
      confidence: 0.9,
    });
    expect(wrong.state).toBe('RECOVERY');
    expect(wrong.recoveryMessage).toBeTruthy();

    // Simulate sensitive banking screen -> must pause safely
    const sensitive = machine.evaluateScreen({
      packageName: 'com.sbi.lotusintouch',
      screenTitle: 'Protected Banking Screen',
      visibleText: [],
      interactiveElements: [],
      detectedButtons: [],
      inputFields: [],
      workflowState: 'SENSITIVE_BLOCKED',
      confidence: 1.0,
      isSensitiveScreen: true,
    });
    expect(sensitive.state).toBe('ERROR_DETECTED');
    expect(sensitive.recoveryMessage).toContain('बँकिंग');

    // Step through remaining steps via user confirmation
    machine.confirmStepCompleted(); // step 2
    machine.confirmStepCompleted(); // step 3
    machine.confirmStepCompleted(); // step 4
    const finalPayload = machine.confirmStepCompleted(); // completed
    expect(finalPayload.isCompleted).toBe(true);
    expect(finalPayload.state).toBe('TASK_COMPLETED');
    expect(finalPayload.completionSummary).toBeTruthy();
  });
});
