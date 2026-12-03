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
  temperature: number,
  preferFastModel = false
) {
  let lastErr: unknown;
  const tried = new Set<string>();
  const modelOrder = preferFastModel
    ? ['gemini-2.5-flash-lite', GEMINI_MODEL, 'gemini-2.0-flash']
    : FALLBACK_MODELS;
  for (const model of modelOrder) {
    if (tried.has(model)) continue;
    tried.add(model);
    try {
      const config: Record<string, unknown> = {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        temperature,
      };
      // Disable hidden thinking tokens on 2.5 models for instant spoken responses
      if (model.includes('2.5')) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }
      return await ai.models.generateContent({
        model,
        contents,
        config,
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
Your replies are SPOKEN ALOUD via Text-to-Speech, so keep them warm, natural, unhurried, and easy to hear:
1. Always respond in the requested language ("en" = English, "hi" = Hindi, "mr" = Marathi).
2. Speak softly, politely, and warmly—reassure them there is never any rush ("Take all the time you need, I am right here with you.").
3. Be visually descriptive when explaining apps or screens: describe what the app logo looks like (colors, icon shape, e.g. "the purple Zepto icon with white letters", "the green WhatsApp phone icon") and where a button sits on the screen.
4. Give ONE calm, clear next tap or action at a time.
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
      operation === 'interpretScreenState'
        ? 'CRITICAL: First inspect visibleText, interactiveElements, detectedButtons, and goalMatches carefully (including partial or camelCase matches like GuitarTuna for guitar tuner). If ANY matching app/button IS on screen right now, set stepStatus="on_track", put that exact matching string in targetLabel, and tell the user to tap it immediately — NEVER say swipe or not found when a match is present. Also NEVER speak raw Android view IDs like "SearchButton" — speak natural friendly words like "the Search bar". Set stepStatus="wrong_step" only if the user clearly opened an unrelated screen, "completed" if userGoal appears finished, or "neutral" if no userGoal.'
        : 'Use recentConversation to remember what the user already told you (e.g., bill type, provider, document name, or previous question) and continue the conversation naturally.',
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
            stepStatus: 'on_track|wrong_step|completed|neutral',
            feedback:
              'If userGoal is set: 2-6 gentle spoken words in targetLanguage saying whether the user is on the right screen or went the wrong way (empty string if no userGoal)',
            summary:
              'gentle, visually descriptive 1-2 sentence spoken summary of what screen is open right now, app colors/logo, and main icons in targetLanguage (never mention package names or developer tools)',
            suggestedNextAction:
              '1 calm spoken instruction in targetLanguage telling the user ONE exact next tap (describing button color/shape/position) and reassuring them to take their time',
            targetLabel:
              'Exact label string copied verbatim from visibleText or interactiveElements that the user should tap next, or empty string if none',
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
    screenContext = null,
  } = req.body as {
    audioBase64?: string;
    mimeType?: string;
    language?: string;
    userName?: string;
    recentConversation?: Array<{ role: 'user' | 'assistant'; text: string }>;
    screenContext?: { screenTitle?: string; visibleText?: string[]; detectedButtons?: string[] } | null;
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
      screenContext,
      memoryInstruction:
        'CRITICAL: Read recentConversation and screenContext carefully to remember the ongoing context and what is on the user screen. Reply concisely in 1-2 warm sentences ready to be spoken aloud.',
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

app.post('/api/ai/interpretScreenImage', async (req: Request, res: Response) => {
  if (!GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const {
    imageBase64,
    mimeType = 'image/jpeg',
    language = 'en',
    userGoal = null,
    previousExpectedAction = null,
  } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    language?: string;
    userGoal?: string | null;
    previousExpectedAction?: string | null;
  };

  if (!imageBase64) {
    res.status(400).json({ error: 'Missing imageBase64' });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const prompt = JSON.stringify({
      task: 'Inspect this laptop/desktop screen screenshot carefully and guide the user toward userGoal.',
      targetLanguage: language,
      userGoal,
      previousExpectedAction,
      rules: [
        'PRIVACY FIRST: If this screen shows banking PIN/UPI PIN/OTP/CVV/password entry, set isSensitiveScreen=true and tell the user to complete it privately.',
        'If userGoal is provided, inspect the visible screen closely. If the button, link, tab, or app they need IS visible on screen right now, set stepStatus="on_track" and tell them the EXACT visible button/text to click — never tell them to scroll or swipe if it is already visible.',
        'If they clicked the wrong menu/page relative to userGoal, set stepStatus="wrong_step" and tell them what to click to go back.',
        'Keep feedback and suggestedNextAction very brief (1-2 short spoken sentences in targetLanguage).',
      ],
      outputSchema: {
        isSensitiveScreen: 'boolean',
        screenTitle: 'short 2-4 word name of what app/website is open',
        stepStatus: 'on_track|wrong_step|completed|neutral',
        feedback: '2-6 spoken words in targetLanguage saying if right or wrong (empty string if no userGoal)',
        summary: '1 short sentence in targetLanguage describing what is on screen',
        suggestedNextAction: '1 short spoken instruction in targetLanguage telling the user what to click next',
        targetLabel: 'exact visible label or button text to click next, or empty string',
      },
    });

    const response = await generateWithFallback(
      ai,
      [
        {
          role: 'user',
          parts: [
            { inlineData: { data: imageBase64, mimeType } },
            { text: prompt },
          ],
        },
      ],
      0.2,
      true
    );

    const parsed = JSON.parse(response.text ?? '{}');
    console.log('[interpretScreenImage] goal:', userGoal ?? '(none)', '| reply:', parsed);
    res.json(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
    res.status(status).json({
      error: status === 429 ? 'Gemini API quota exceeded for this key' : 'Screen vision failed',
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

  if (operation === 'interpretScreenState') {
    const visible = Array.isArray(input.visibleText) ? input.visibleText : [];
    const matches = Array.isArray(input.goalMatches) ? input.goalMatches : [];
    console.log('[interpretScreenState] goal:', input.userGoal ?? '(none)', '| visibleCount:', visible.length, '| matches:', matches);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const response = await generateWithFallback(
      ai,
      buildPrompt(operation, language, input),
      0.2,
      operation === 'interpretScreenState'
    );

    const text = response.text ?? '{}';
    const parsed = JSON.parse(text);
    if (operation === 'interpretScreenState') {
      console.log('[interpretScreenState] reply:', parsed);
    }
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
