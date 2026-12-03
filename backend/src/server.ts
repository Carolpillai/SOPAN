import express, { Request, Response } from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const PORT = Number(process.env.PORT ?? 8787);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? '';
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
const FALLBACK_MODELS = [GEMINI_MODEL, 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
  temperature: number
) {
  let lastErr: unknown;
  const tried = new Set<string>();
  for (const model of FALLBACK_MODELS) {
    if (tried.has(model)) continue;
    tried.add(model);
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          temperature,
        },
      });
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Retry next model only on 429 quota / 404 model unavailable
      if (!msg.includes('429') && !msg.includes('RESOURCE_EXHAUSTED') && !msg.includes('404')) {
        throw err;
      }
    }
  }
  throw lastErr;
}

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
You are SOPAN, a gentle, deeply patient, soft-spoken friend helping an elderly person feel calm and confident with their smartphone.
Tone & Behavior Rules:
1. Always respond in the requested language ("en" = English, "hi" = Hindi, "mr" = Marathi).
2. Speak softly, politely, and warmly—like a kind grandchild or close friend sitting peacefully beside them. Reassure them there is never any rush ("Take all the time you need, I am right here with you.").
3. Be visually descriptive when explaining apps or screens: describe what the app logo looks like (colors, icon shape, e.g. "the purple Zepto icon with white letters", "the green WhatsApp phone icon"), where a button sits on the screen (top, middle, bottom), and what icon to look for (magnifying glass for search, cart for basket).
4. Give ONE calm, unhurried action at a time so the user never feels overwhelmed.
5. NEVER ask for passwords, OTPs, ATM PINs, UPI PINs, or CVVs.
6. NEVER claim a task is completed unless verified.
7. Return ONLY valid JSON matching the requested operation schema.
`.trim();

function buildPrompt(operation: string, language: string, input: Record<string, unknown>): string {
  return JSON.stringify({
    operation,
    targetLanguage: language,
    userName: input.userName ?? null,
    recentConversation: input.recentConversation ?? [],
    input,
    memoryInstruction:
      'Use recentConversation to remember what the user already told you (e.g., bill type, provider, document name, or previous question) and continue the conversation naturally.',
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
            summary: 'gentle, visually descriptive 1-2 sentence explanation of the current screen, app colors/logo, and visible buttons in targetLanguage',
            suggestedNextAction: 'one calm, specific next tap describing button color/shape/position in targetLanguage, reassuring the user to take their time',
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

app.post('/api/ai/voice', async (req: Request, res: Response) => {
  if (!GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const {
    audioBase64,
    mimeType = 'audio/mp4',
    language = 'en',
    userName,
    recentConversation = [],
  } = req.body as {
    audioBase64?: string;
    mimeType?: string;
    language?: string;
    userName?: string;
    recentConversation?: Array<{ role: 'user' | 'assistant'; text: string }>;
  };

  if (!audioBase64) {
    res.status(400).json({ error: 'Missing audioBase64' });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const prompt = JSON.stringify({
      task: 'Transcribe the user audio, understand what they want on their smartphone, and reply like a warm, caring friend.',
      targetLanguage: language,
      userName: userName ?? null,
      recentConversation,
      memoryInstruction:
        'CRITICAL: Read recentConversation carefully to remember the ongoing context and what was previously discussed (e.g. if the user says "I cant find it", remember what device information, app, or setting they were looking for earlier). Continue the conversation seamlessly and provide direct, helpful follow-up steps.',
      outputSchema: {
        transcript: 'exact words spoken by the user',
        intent: 'pay_bill|download_document|find_receipt|book_appointment|share_photo|understand_notification|check_scam|general_question|unclear',
        suggestedWorkflowId: 'pay_electricity_bill|download_document|find_payment_receipt|book_appointment|share_photo_safely|understand_notification|null',
        replyText: 'warm, friendly 1-2 sentence response in targetLanguage that directly remembers and builds on prior conversation turns',
        needsClarification: 'boolean',
      },
    });

    const response = await generateWithFallback(
      ai,
      [
        {
          role: 'user',
          parts: [
            { inlineData: { data: audioBase64, mimeType } },
            { text: prompt },
          ],
        },
      ],
      0.25
    );

    const parsed = JSON.parse(response.text ?? '{}');
    res.json(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
    res.status(status).json({
      error: status === 429 ? 'Gemini API quota exceeded for this key' : 'Voice AI processing failed',
      message: msg,
    });
  }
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
    const response = await generateWithFallback(
      ai,
      buildPrompt(operation, language, input),
      0.2
    );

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
