import { SupportedLanguage } from '@/i18n';
import { SessionMode } from '@/types/domain';
import {
  pickLocalized,
  ScaffoldingLevel,
  ScreenStateSnapshot,
  selectInstructionByScaffolding,
  StepGuidancePayload,
  WorkflowDefinition,
  WorkflowState,
  WorkflowStep,
} from './types';

export const CONFIDENCE_THRESHOLD = 0.7;

export interface StateMachineTelemetry {
  instructionsShown: number;
  assistancePrompts: number;
  mistakesCount: number;
  recoveryAttempts: number;
  startedAtMs: number;
}

export class WorkflowStateMachine {
  private readonly workflow: WorkflowDefinition;
  private language: SupportedLanguage;
  private mode: SessionMode;
  private scaffolding: ScaffoldingLevel;

  private state: WorkflowState = 'START';
  private currentStepIndex = 0;
  private needsClarification = false;
  private clarificationQuestion?: string;
  private recoveryMessage?: string;
  private lastScreenSnapshot?: ScreenStateSnapshot;

  public telemetry: StateMachineTelemetry;

  constructor(
    workflow: WorkflowDefinition,
    options: {
      language: SupportedLanguage;
      mode: SessionMode;
      scaffolding?: ScaffoldingLevel;
    }
  ) {
    this.workflow = workflow;
    this.language = options.language;
    this.mode = options.mode;
    this.scaffolding = options.scaffolding ?? 'detailed';
    this.telemetry = {
      instructionsShown: 0,
      assistancePrompts: 0,
      mistakesCount: 0,
      recoveryAttempts: 0,
      startedAtMs: Date.now(),
    };
  }

  public setLanguage(language: SupportedLanguage): void {
    this.language = language;
  }

  public setMode(mode: SessionMode): void {
    this.mode = mode;
  }

  public getState(): WorkflowState {
    return this.state;
  }

  public getCurrentStep(): WorkflowStep | undefined {
    return this.workflow.steps[this.currentStepIndex];
  }

  public start(): StepGuidancePayload {
    this.state = 'INTENT_IDENTIFIED';
    this.state = 'WORKFLOW_SELECTED';
    this.currentStepIndex = 0;
    this.needsClarification = false;
    this.recoveryMessage = undefined;
    this.state = 'INSTRUCTION_PRESENTED';
    this.telemetry.instructionsShown += 1;
    return this.buildPayload();
  }

  /**
   * Evaluates a real or simulated Android screen snapshot against the current step's validation rule.
   * Never hallucinates completion or buttons; asks for clarification if confidence < CONFIDENCE_THRESHOLD.
   */
  public evaluateScreen(snapshot: ScreenStateSnapshot): StepGuidancePayload {
    this.lastScreenSnapshot = snapshot;
    this.state = 'SCREEN_ANALYSED';

    if (snapshot.isSensitiveScreen) {
      this.state = 'ERROR_DETECTED';
      this.recoveryMessage =
        this.language === 'hi'
          ? 'यह एक सुरक्षित बैंकिंग/पिन स्क्रीन है। आपकी सुरक्षा के लिए सोपान यहाँ रुक गया है।'
          : this.language === 'mr'
            ? 'ही सुरक्षित बँकिंग/पिन स्क्रीन आहे. तुमच्या सुरक्षिततेसाठी सोपान येथे थांबला आहे.'
            : 'Protected banking or PIN screen detected. SOPAN has paused for your safety.';
      return this.buildPayload();
    }

    const step = this.getCurrentStep();
    if (!step) {
      this.state = 'TASK_COMPLETED';
      return this.buildPayload();
    }

    // Confidence threshold gate
    if (snapshot.confidence < Math.max(CONFIDENCE_THRESHOLD, step.validationRule.minimumConfidence)) {
      this.needsClarification = true;
      this.clarificationQuestion =
        this.language === 'hi'
          ? `स्क्रीन स्पष्ट नहीं है। क्या आप "${step.expectedScreenState}" पर हैं?`
          : this.language === 'mr'
            ? `स्क्रीन स्पष्ट नाही. तुम्ही "${step.expectedScreenState}" वर आहात का?`
            : `I am not completely sure which screen is open. Are you on "${step.expectedScreenState}"?`;
      this.telemetry.assistancePrompts += 1;
      return this.buildPayload();
    }

    // Check if the screen matches the NEXT step (meaning user already completed the current step!)
    const nextStep = this.workflow.steps[this.currentStepIndex + 1];
    if (nextStep && this.matchesValidationRule(snapshot, nextStep)) {
      this.state = 'ACTION_VERIFIED';
      this.needsClarification = false;
      this.recoveryMessage = undefined;
      this.currentStepIndex += 1;
      this.state = 'INSTRUCTION_PRESENTED';
      this.telemetry.instructionsShown += 1;
      return this.buildPayload();
    }

    // Check if the screen matches the FINAL completion state
    if (
      this.currentStepIndex === this.workflow.steps.length - 1 &&
      this.matchesValidationRule(snapshot, step) &&
      (snapshot.workflowState === 'DOWNLOAD_COMPLETE' ||
        snapshot.workflowState === 'PAYMENT_RECEIPT' ||
        snapshot.workflowState === 'RECEIPT_VIEW' ||
        snapshot.workflowState === 'BOOKING_CONFIRMED' ||
        snapshot.workflowState === 'SENT_CONFIRMED')
    ) {
      this.state = 'TASK_COMPLETED';
      this.needsClarification = false;
      this.recoveryMessage = undefined;
      return this.buildPayload();
    }

    // Check if current step screen is visible
    if (this.matchesValidationRule(snapshot, step)) {
      this.state = 'APPLICATION_OPENED';
      this.state = 'INSTRUCTION_PRESENTED';
      this.needsClarification = false;
      this.recoveryMessage = undefined;
      return this.buildPayload();
    }

    // Unexpected screen -> ERROR_DETECTED -> RECOVERY
    this.state = 'ERROR_DETECTED';
    this.telemetry.mistakesCount += 1;
    this.telemetry.recoveryAttempts += 1;
    this.state = 'RECOVERY';
    this.recoveryMessage = `${pickLocalized(step.recoveryPath.explanation, this.language)} ${pickLocalized(step.recoveryPath.actionInstruction, this.language)}`;
    this.needsClarification = false;
    return this.buildPayload();
  }

  /**
   * User confirms they completed the current step (or answered clarification Yes).
   */
  public confirmStepCompleted(): StepGuidancePayload {
    this.needsClarification = false;
    this.clarificationQuestion = undefined;
    this.recoveryMessage = undefined;
    this.state = 'USER_ACTION_COMPLETED';
    this.state = 'ACTION_VERIFIED';

    if (this.currentStepIndex >= this.workflow.steps.length - 1) {
      this.state = 'TASK_COMPLETED';
      return this.buildPayload();
    }

    this.currentStepIndex += 1;
    this.state = 'INSTRUCTION_PRESENTED';
    this.telemetry.instructionsShown += 1;
    return this.buildPayload();
  }

  /**
   * User reports they are stuck or made a mistake.
   */
  public triggerRecovery(): StepGuidancePayload {
    const step = this.getCurrentStep();
    this.state = 'ERROR_DETECTED';
    this.telemetry.mistakesCount += 1;
    this.telemetry.recoveryAttempts += 1;
    this.telemetry.assistancePrompts += 1;
    this.state = 'RECOVERY';
    this.needsClarification = false;

    if (step) {
      this.recoveryMessage = `${pickLocalized(step.recoveryPath.explanation, this.language)} ${pickLocalized(step.recoveryPath.actionInstruction, this.language)}`;
    }
    return this.buildPayload();
  }

  public requestExtraHint(): void {
    this.telemetry.assistancePrompts += 1;
  }

  public getElapsedSeconds(): number {
    return Math.max(1, Math.round((Date.now() - this.telemetry.startedAtMs) / 1000));
  }

  private matchesValidationRule(snapshot: ScreenStateSnapshot, step: WorkflowStep): boolean {
    if (snapshot.workflowState === step.expectedScreenState) {
      return true;
    }
    const haystack = [
      snapshot.screenTitle,
      ...snapshot.visibleText,
      ...snapshot.detectedButtons,
      ...snapshot.interactiveElements,
    ]
      .join(' ')
      .toLowerCase();

    return step.validationRule.expectedScreenKeywords.some((kw) =>
      haystack.includes(kw.toLowerCase())
    );
  }

  public buildPayload(): StepGuidancePayload {
    const totalSteps = this.workflow.steps.length;
    const isCompleted = this.state === 'TASK_COMPLETED';
    const step = this.getCurrentStep() ?? this.workflow.steps[totalSteps - 1]!;

    return {
      state: this.state,
      stepIndex: Math.min(this.currentStepIndex, totalSteps - 1),
      totalSteps,
      instruction: selectInstructionByScaffolding(
        step,
        this.mode,
        this.scaffolding,
        this.language
      ),
      whyThisMatters: pickLocalized(step.whyThisMatters, this.language),
      termHelper: step.termExplanation
        ? {
            term: pickLocalized(step.termExplanation.term, this.language),
            meaning: pickLocalized(step.termExplanation.meaning, this.language),
          }
        : undefined,
      needsClarification: this.needsClarification,
      clarificationQuestion: this.clarificationQuestion,
      recoveryMessage: this.recoveryMessage,
      isCompleted,
      completionSummary: isCompleted
        ? pickLocalized(this.workflow.summaryLearned, this.language)
        : undefined,
    };
  }
}
