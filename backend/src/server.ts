import express, { Request, Response } from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));

const PORT = Number(process.env.PORT ?? 8787);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? '';
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';

const ALLOWED_OPERATIONS = new Set([
  'classifyIntent',
  'identifyWorkflow',
  'explainInstruction',
  'interpretScreenState',
  'explainError',
  'analyseSuspiciousMessage',
  'personaliseGuidance',
  'summariseLearningProgress',
]);

const SYSTEM_INSTRUCTION = `
You are SOPAN, an empathetic, patient digital independence companion for elderly smartphone users in India.
Strict rules:
1. Always respond in the requested language ("en" = English, "hi" = Hindi, "mr" = Marathi).
2. Use simple, respectful, everyday language. Avoid technical jargon.
3. Give ONE clear action at a time. Never overwhelm the user.
4. NEVER ask for passwords, OTPs, ATM PINs, UPI PINs, or CVVs.
5. NEVER claim a task is completed unless verified.
6. Return ONLY valid JSON matching the requested operation schema.
`.trim();

function buildPrompt(operation: string, language: string, input: Record<string, unknown>): string {
  return JSON.stringify({
    operation,
    targetLanguage: language,
    input,
    outputRequirements:
      operation === 'classifyIntent'
        ? {
            intent: 'pay_bill|download_document|find_receipt|book_appointment|share_photo|understand_notification|check_scam|general_question|unclear',
            confidence: 'number 0..1',
            suggestedWorkflowId: 'optional string',
            replyText: 'warm 1-2 sentence response in targetLanguage',
            needsClarification: 'boolean',
            clarificationQuestion: 'optional string in targetLanguage',
          }
        : operation === 'interpretScreenState'
          ? {
              summary: 'simple 1 sentence description of the screen in targetLanguage',
              suggestedNextAction: 'one simple next tap in targetLanguage',
            }
          : {
              simpleInstruction: 'one short step in targetLanguage',
              whyThisMatters: 'brief encouraging reason in targetLanguage',
            },
  });
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'sopan-ai-backend',
    geminiConfigured: Boolean(GEMINI_API_KEY),
  });
});

app.post('/api/ai/:operation', async (req: Request, res: Response) => {
  const operation = String(req.params.operation ?? '');
  if (!ALLOWED_OPERATIONS.has(operation)) {
    res.status(400).json({ error: 'Unsupported AI operation' });
    return;
  }

  if (!GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Mobile app should use offline fallback.',
    });
    return;
  }

  const { language = 'en', input = {} } = req.body as {
    language?: string;
    input?: Record<string, unknown>;
  };

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: buildPrompt(operation, language, input),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const text = response.text ?? '{}';
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (err) {
    res.status(500).json({
      error: 'AI processing failed',
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

app.listen(PORT, () => {
  console.log(`SOPAN AI backend listening on port ${PORT}`);
});
