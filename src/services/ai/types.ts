import { SupportedLanguage } from '@/i18n';
import { SafetyRiskLevel } from '@/types/domain';

export type AIOperationName =
  | 'classifyIntent'
  | 'identifyWorkflow'
  | 'explainInstruction'
  | 'interpretScreenState'
  | 'explainError'
  | 'analyseSuspiciousMessage'
  | 'personaliseGuidance'
  | 'summariseLearningProgress';

export interface ClassifyIntentResult {
  intent:
    | 'pay_bill'
    | 'download_document'
    | 'find_receipt'
    | 'book_appointment'
    | 'share_photo'
    | 'understand_notification'
    | 'check_scam'
    | 'general_question'
    | 'unclear';
  confidence: number;
  suggestedWorkflowId?: string;
  replyText: string;
  needsClarification: boolean;
  clarificationQuestion?: string;
  isFallback: boolean;
}

export interface ExplainInstructionResult {
  simpleInstruction: string;
  whyThisMatters: string;
  isFallback: boolean;
}

export interface InterpretScreenResult {
  summary: string;
  suggestedNextAction: string;
  confidence: number;
  needsClarification: boolean;
  isFallback: boolean;
}

export interface AnalyseSuspiciousMessageAIResult {
  riskLevel: SafetyRiskLevel;
  explanation: string;
  indicators: string[];
  recommendedAction: string;
  isFallback: boolean;
}

export interface AIRequestPayload {
  operation: AIOperationName;
  language: SupportedLanguage;
  input: Record<string, unknown>;
}
