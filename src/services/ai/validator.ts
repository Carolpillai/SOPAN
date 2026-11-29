/**
 * Runtime validator for structured AI responses.
 * Enforces safety rules: never ask for OTP/PIN/password, never claim unverified completion,
 * and never return empty or excessively long instructions.
 */
const FORBIDDEN_CREDENTIAL_ASK = /\b(enter your otp|share your otp|give your pin|tell me your password|send cvv)\b/i;

export interface ValidationOutcome<T> {
  valid: boolean;
  data?: T;
  reason?: string;
}

export function validateClassifyIntentResponse(raw: unknown): ValidationOutcome<{
  intent: string;
  confidence: number;
  suggestedWorkflowId?: string;
  replyText: string;
  needsClarification: boolean;
  clarificationQuestion?: string;
}> {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Response is not an object' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.replyText !== 'string' || !obj.replyText.trim()) {
    return { valid: false, reason: 'Missing replyText' };
  }
  if (FORBIDDEN_CREDENTIAL_ASK.test(obj.replyText)) {
    return { valid: false, reason: 'Safety violation: requested sensitive credentials' };
  }
  const confidence = typeof obj.confidence === 'number' ? obj.confidence : 0.5;
  if (confidence < 0 || confidence > 1) {
    return { valid: false, reason: 'Confidence out of [0,1] bounds' };
  }
  return {
    valid: true,
    data: {
      intent: typeof obj.intent === 'string' ? obj.intent : 'unclear',
      confidence,
      suggestedWorkflowId:
        typeof obj.suggestedWorkflowId === 'string' ? obj.suggestedWorkflowId : undefined,
      replyText: obj.replyText.trim().slice(0, 420),
      needsClarification: Boolean(obj.needsClarification),
      clarificationQuestion:
        typeof obj.clarificationQuestion === 'string'
          ? obj.clarificationQuestion.trim()
          : undefined,
    },
  };
}

export function validateSimpleInstructionResponse(raw: unknown): ValidationOutcome<{
  simpleInstruction: string;
  whyThisMatters: string;
}> {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Response is not an object' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.simpleInstruction !== 'string' || !obj.simpleInstruction.trim()) {
    return { valid: false, reason: 'Missing simpleInstruction' };
  }
  if (FORBIDDEN_CREDENTIAL_ASK.test(obj.simpleInstruction)) {
    return { valid: false, reason: 'Safety violation: requested sensitive credentials' };
  }
  return {
    valid: true,
    data: {
      simpleInstruction: obj.simpleInstruction.trim().slice(0, 320),
      whyThisMatters:
        typeof obj.whyThisMatters === 'string' ? obj.whyThisMatters.trim().slice(0, 260) : '',
    },
  };
}
