import { SupportedLanguage } from '@/i18n';
import { SessionMode } from '@/types/domain';

export type WorkflowState =
  | 'START'
  | 'INTENT_IDENTIFIED'
  | 'WORKFLOW_SELECTED'
  | 'APPLICATION_OPENED'
  | 'SCREEN_ANALYSED'
  | 'INSTRUCTION_PRESENTED'
  | 'USER_ACTION_COMPLETED'
  | 'ACTION_VERIFIED'
  | 'ERROR_DETECTED'
  | 'RECOVERY'
  | 'TASK_COMPLETED';

export interface LocalizedText {
  en: string;
  hi: string;
  mr: string;
}

export interface ScreenStateSnapshot {
  packageName: string;
  screenTitle: string;
  visibleText: string[];
  interactiveElements: string[];
  detectedButtons: string[];
  inputFields: string[];
  workflowState: string;
  confidence: number;
  isSensitiveScreen?: boolean;
  source?: 'accessibility' | 'ocr' | 'demo' | 'manual';
  timestamp?: string;
}

export interface ValidationRule {
  expectedPackagePrefix?: string;
  expectedScreenKeywords: string[];
  expectedButtons?: string[];
  minimumConfidence: number;
}

export interface RecoveryPath {
  trigger: string;
  explanation: LocalizedText;
  actionInstruction: LocalizedText;
}

export interface WorkflowStep {
  stepId: string;
  stepNumber: number;
  expectedScreenState: string;
  instructionDetailed: LocalizedText;
  instructionShort: LocalizedText;
  instructionMinimal: LocalizedText;
  whyThisMatters: LocalizedText;
  termExplanation?: {
    term: LocalizedText;
    meaning: LocalizedText;
  };
  validationRule: ValidationRule;
  recoveryPath: RecoveryPath;
}

export interface WorkflowDefinition {
  workflowId: string;
  name: LocalizedText;
  description: LocalizedText;
  category: 'documents' | 'bills' | 'appointments' | 'communication' | 'basics';
  estimatedMinutes: number;
  supportedApplications: string[];
  initialState: string;
  safetyConstraints: LocalizedText[];
  completionCondition: LocalizedText;
  steps: WorkflowStep[];
  summaryLearned: LocalizedText;
}

export interface StepGuidancePayload {
  state: WorkflowState;
  stepIndex: number;
  totalSteps: number;
  instruction: string;
  whyThisMatters: string;
  termHelper?: { term: string; meaning: string };
  needsClarification: boolean;
  clarificationQuestion?: string;
  recoveryMessage?: string;
  isCompleted: boolean;
  completionSummary?: string;
}

export type ScaffoldingLevel = 'detailed' | 'concise' | 'minimal';

export function pickLocalized(text: LocalizedText, lang: SupportedLanguage): string {
  return text[lang] ?? text.en;
}

export function selectInstructionByScaffolding(
  step: WorkflowStep,
  mode: SessionMode,
  scaffolding: ScaffoldingLevel,
  lang: SupportedLanguage
): string {
  if (mode === 'help') {
    return pickLocalized(step.instructionShort, lang);
  }
  if (scaffolding === 'minimal') {
    return pickLocalized(step.instructionMinimal, lang);
  }
  if (scaffolding === 'concise') {
    return pickLocalized(step.instructionShort, lang);
  }
  return pickLocalized(step.instructionDetailed, lang);
}
