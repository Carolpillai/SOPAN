import { classifyUserIntent } from '@/services/ai/orchestrator';
import {
  validateClassifyIntentResponse,
  validateSimpleInstructionResponse,
} from '@/services/ai/validator';

describe('AI Orchestrator & Response Validator', () => {
  it('understands Hindi, Marathi, and English intents offline via deterministic fallback', async () => {
    const hiRes = await classifyUserIntent('Mujhe electricity bill bharna hai.', 'hi');
    expect(hiRes.suggestedWorkflowId).toBe('pay_electricity_bill');
    expect(hiRes.isFallback).toBe(true);

    const mrReceipt = await classifyUserIntent('Mala receipt kuthe milel?', 'mr');
    expect(mrReceipt.suggestedWorkflowId).toBe('find_payment_receipt');

    const mrDoc = await classifyUserIntent('Mala ek document download karaycha aahe.', 'mr');
    expect(mrDoc.suggestedWorkflowId).toBe('download_document');
  });

  it('rejects invalid or unsafe AI responses that ask for OTP/PIN', () => {
    const unsafe = validateClassifyIntentResponse({
      intent: 'pay_bill',
      confidence: 0.9,
      replyText: 'Please enter your OTP and give your PIN to continue.',
      needsClarification: false,
    });
    expect(unsafe.valid).toBe(false);

    const missing = validateSimpleInstructionResponse({ wrongField: 'abc' });
    expect(missing.valid).toBe(false);

    const valid = validateSimpleInstructionResponse({
      simpleInstruction: 'Tap My Documents.',
      whyThisMatters: 'Your certificates are saved there.',
    });
    expect(valid.valid).toBe(true);
  });
});
