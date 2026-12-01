import { SupportedLanguage } from '@/i18n';
import {
  AIRequestPayload,
  ClassifyIntentResult,
  ExplainInstructionResult,
  InterpretScreenResult,
} from './types';
import {
  validateClassifyIntentResponse,
  validateSimpleInstructionResponse,
} from './validator';
import { ScreenStateSnapshot } from '@/services/workflow/types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';
const REQUEST_TIMEOUT_MS = 9000;

async function callBackendAI(payload: AIRequestPayload): Promise<unknown | null> {
  if (!API_BASE_URL) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/ai/${payload.operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: payload.language,
        input: payload.input,
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface VoiceAudioAIResult {
  transcript: string;
  replyText: string;
  suggestedWorkflowId?: string;
  needsClarification: boolean;
}

export type VoiceAudioResponse =
  | { ok: true; data: VoiceAudioAIResult }
  | { ok: false; errorDetail: string };

export async function sendVoiceAudioToAI(
  audioBase64: string,
  mimeType: string,
  language: SupportedLanguage,
  options?: {
    userName?: string;
    recentConversation?: ConversationTurn[];
  }
): Promise<VoiceAudioResponse> {
  if (!API_BASE_URL) {
    return { ok: false, errorDetail: 'EXPO_PUBLIC_API_URL is empty' };
  }

  const targetUrl = `${API_BASE_URL}/api/ai/voice`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType,
        language,
        userName: options?.userName,
        recentConversation: options?.recentConversation ?? [],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        ok: false,
        errorDetail: `Backend ${targetUrl} returned HTTP ${response.status}: ${errText.slice(0, 140)}`,
      };
    }
    const raw = (await response.json()) as Record<string, unknown>;
    if (typeof raw.replyText !== 'string' || !raw.replyText.trim()) {
      return { ok: false, errorDetail: `Invalid JSON from ${targetUrl}` };
    }

    return {
      ok: true,
      data: {
        transcript:
          typeof raw.transcript === 'string' && raw.transcript.trim()
            ? raw.transcript.trim()
            : '(Voice message)',
        replyText: raw.replyText.trim(),
        suggestedWorkflowId:
          typeof raw.suggestedWorkflowId === 'string' && raw.suggestedWorkflowId !== 'null'
            ? raw.suggestedWorkflowId
            : undefined,
        needsClarification: Boolean(raw.needsClarification),
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown network error';
    return { ok: false, errorDetail: `Failed calling ${targetUrl}: ${msg}` };
  } finally {
    clearTimeout(timer);
  }
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * Multilingual intent classification (English, Hindi, Marathi + transliterated phrases).
 * Includes recent conversation history and user's preferred name for real conversational memory.
 */
export async function classifyUserIntent(
  utterance: string,
  language: SupportedLanguage,
  options?: {
    history?: ConversationTurn[];
    userName?: string;
  }
): Promise<ClassifyIntentResult> {
  const recentHistory = (options?.history ?? []).slice(-10);
  const remote = await callBackendAI({
    operation: 'classifyIntent',
    language,
    input: {
      utterance,
      userName: options?.userName || undefined,
      recentConversation: recentHistory,
    },
  });

  if (remote) {
    const validated = validateClassifyIntentResponse(remote);
    if (validated.valid && validated.data) {
      return {
        intent: validated.data.intent as ClassifyIntentResult['intent'],
        confidence: validated.data.confidence,
        suggestedWorkflowId: validated.data.suggestedWorkflowId,
        replyText: validated.data.replyText,
        needsClarification: validated.data.needsClarification,
        clarificationQuestion: validated.data.clarificationQuestion,
        isFallback: false,
      };
    }
  }

  return deterministicIntentFallback(utterance, language);
}

export function deterministicIntentFallback(
  utterance: string,
  language: SupportedLanguage
): ClassifyIntentResult {
  const q = utterance.toLowerCase();

  // Electricity / Bill payment
  if (/(electricity|bijli|bill|वीज|बिजली|बिल|bharna|bhara|pay)/.test(q)) {
    return {
      intent: 'pay_bill',
      confidence: 0.9,
      suggestedWorkflowId: 'pay_electricity_bill',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'अरे बिल्कुल, चिंता मत कीजिए! मैं आपके साथ हूँ। चलिए साथ मिलकर एक-एक कदम बिजली का बिल भरना सीखते हैं।'
          : language === 'mr'
            ? 'अरे अजिबात काळजी करू नका! मी तुमच्या सोबत आहे. चला आपण मिळून एक-एक पायरीने वीज बिल भरायला शिकूया.'
            : 'Of course, my friend! Do not worry at all—I am right here with you. Let us go through your electricity bill together, one calm step at a time.',
    };
  }

  // Receipt finding
  if (/(receipt|rasid|रसीद|पावती|pavati|kuthe|kahan|where.*payment)/.test(q)) {
    return {
      intent: 'find_receipt',
      confidence: 0.88,
      suggestedWorkflowId: 'find_payment_receipt',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'आपकी भुगतान रसीद Payment History में सुरक्षित रहती है। आइए मैं आपको दिखाता हूँ।'
          : language === 'mr'
            ? 'तुमची पेमेंट पावती Payment History मध्ये असते. चला मी तुम्हाला दाखवतो की ती कशी शोधायची.'
            : 'Your payment receipts are kept in Transaction History. Let me show you step by step.',
    };
  }

  // Document download
  if (/(document|download|pdf|certificate|दस्तावेज़|डॉक्युमेंट|डाउनलोड|कागदपत्र)/.test(q)) {
    return {
      intent: 'download_document',
      confidence: 0.92,
      suggestedWorkflowId: 'download_document',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'ज़रूर दोस्त! हम अभी आपका दस्तावेज़ सुरक्षित तरीके से डाउनलोड करना और फ़ोन में ढूँढना सीखेंगे।'
          : language === 'mr'
            ? 'नक्कीच! आपण आत्ताच सुरक्षितपणे डॉक्युमेंट डाउनलोड करणे आणि फोनमध्ये शोधणे शिकूया.'
            : 'Happy to help, friend! I will walk you through downloading your document safely and finding it right on your phone.',
    };
  }

  // Appointment
  if (/(doctor|appointment|clinic|अपॉइंटमेंट|डॉक्टर|अपॉईंटमेंट)/.test(q)) {
    return {
      intent: 'book_appointment',
      confidence: 0.86,
      suggestedWorkflowId: 'book_appointment',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'आइए शांति से डॉक्टर की अपॉइंटमेंट बुक करना सीखते हैं।'
          : language === 'mr'
            ? 'चला शांतपणे डॉक्टरांची अपॉइंटमेंट बुक करायला शिकूया.'
            : 'Let us calmly practice booking a doctor appointment step by step.',
    };
  }

  // Share photo
  if (/(photo|share|whatsapp|send|फ़ोटो|फोटो|शेअर|साझा)/.test(q)) {
    return {
      intent: 'share_photo',
      confidence: 0.85,
      suggestedWorkflowId: 'share_photo_safely',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'मैं आपको सही व्यक्ति को सुरक्षित रूप से फ़ोटो भेजना सिखाता हूँ।'
          : language === 'mr'
            ? 'मी तुम्हाला योग्य व्यक्तीला सुरक्षितपणे फोटो पाठवायला शिकवतो.'
            : 'I will guide you on sharing a photo with the right person safely.',
    };
  }

  // Notification
  if (/(notification|alert|message.*top|नोटिफ़िकेशन|नोटिफिकेशन|सूचना)/.test(q)) {
    return {
      intent: 'understand_notification',
      confidence: 0.84,
      suggestedWorkflowId: 'understand_notification',
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'आइए फ़ोन के ऊपर आने वाले नोटिफ़िकेशन को पहचानना सीखते हैं।'
          : language === 'mr'
            ? 'चला फोनवर येणारे नोटिफिकेशन ओळखायला शिकूया.'
            : 'Let us learn how to read and check phone notifications safely.',
    };
  }

  // Scam check
  if (/(scam|fraud|fake|otp|link|suspicious|धोखाधड़ी|फसवणूक|संशयास्पद)/.test(q)) {
    return {
      intent: 'check_scam',
      confidence: 0.9,
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'आप संदिग्ध संदेश को हमारे सुरक्षा केंद्र में पेस्ट करके जांच सकते हैं। कभी किसी को OTP न दें।'
          : language === 'mr'
            ? 'तुम्ही संशयास्पद संदेश आमच्या सुरक्षा केंद्रात तपासून पाहू शकता. कधीही कोणाला OTP देऊ नका.'
            : 'You can paste any suspicious message in the Digital Safety Centre to check it. Never share an OTP.',
    };
  }

  return {
    intent: 'unclear',
    confidence: 0.4,
    needsClarification: true,
    isFallback: true,
    clarificationQuestion:
      language === 'hi'
        ? 'क्या आप बिजली बिल भरना, दस्तावेज़ डाउनलोड करना, या रसीद ढूँढना चाहते हैं?'
        : language === 'mr'
          ? 'तुम्हाला वीज बिल भरायचे आहे, डॉक्युमेंट डाउनलोड करायचे आहे, की पावती शोधायची आहे?'
          : 'Would you like help paying a bill, downloading a document, or finding a receipt?',
    replyText:
      language === 'hi'
        ? 'मैं आपकी मदद के लिए तैयार हूँ। कृपया बताएं कि आप क्या करना चाहते हैं—जैसे बिल भरना या दस्तावेज़ डाउनलोड करना?'
        : language === 'mr'
          ? 'मी मदतीसाठी तयार आहे. तुम्हाला नक्की काय करायचे आहे ते सांगा—जसे वीज बिल भरणे किंवा डॉक्युमेंट डाउनलोड करणे?'
          : 'I am here to help. Could you tell me if you want to pay a bill, download a document, or check a message?',
  };
}

export async function explainStepSimply(
  instruction: string,
  language: SupportedLanguage
): Promise<ExplainInstructionResult> {
  const remote = await callBackendAI({
    operation: 'explainInstruction',
    language,
    input: { instruction },
  });

  if (remote) {
    const validated = validateSimpleInstructionResponse(remote);
    if (validated.valid && validated.data) {
      return { ...validated.data, isFallback: false };
    }
  }

  return {
    simpleInstruction: instruction,
    whyThisMatters:
      language === 'hi'
        ? 'एक समय में एक कदम करने से गलती नहीं होती।'
        : language === 'mr'
          ? 'एका वेळी एकच पायरी केल्यास चूक होत नाही.'
          : 'Taking one clear step at a time keeps everything calm and accurate.',
    isFallback: true,
  };
}

export async function interpretScreenWithAI(
  snapshot: ScreenStateSnapshot,
  language: SupportedLanguage
): Promise<InterpretScreenResult> {
  if (snapshot.isSensitiveScreen) {
    return {
      summary:
        language === 'hi'
          ? 'सुरक्षित बैंकिंग स्क्रीन — सोपान ने गोपनीयता के लिए निरीक्षण रोक दिया है।'
          : language === 'mr'
            ? 'सुरक्षित बँकिंग स्क्रीन — गोपनीयतेसाठी सोपानने तपासणी थांबवली आहे.'
            : 'Protected banking or PIN screen — SOPAN paused inspection for your privacy.',
      suggestedNextAction:
        language === 'hi'
          ? 'अपने आप सुरक्षित रूप से पूरा करें और कभी OTP/PIN साझा न करें।'
          : language === 'mr'
            ? 'स्वतः सुरक्षितपणे पूर्ण करा आणि कधीही OTP/PIN शेअर करू नका.'
            : 'Complete this sensitive screen privately and never share your OTP or PIN.',
      confidence: 1.0,
      needsClarification: false,
      isFallback: true,
    };
  }

  const remote = await callBackendAI({
    operation: 'interpretScreenState',
    language,
    input: {
      screenTitle: snapshot.screenTitle,
      detectedButtons: snapshot.detectedButtons.slice(0, 8),
      workflowState: snapshot.workflowState,
      confidence: snapshot.confidence,
    },
  });

  if (remote && typeof remote === 'object') {
    const obj = remote as Record<string, unknown>;
    if (typeof obj.summary === 'string' && typeof obj.suggestedNextAction === 'string') {
      return {
        summary: obj.summary,
        suggestedNextAction: obj.suggestedNextAction,
        confidence: snapshot.confidence,
        needsClarification: snapshot.confidence < 0.7,
        isFallback: false,
      };
    }
  }

  const firstButton = snapshot.detectedButtons[0];
  return {
    summary:
      language === 'hi'
        ? `आप अभी "${snapshot.screenTitle}" स्क्रीन पर हैं।`
        : language === 'mr'
          ? `तुम्ही सध्या "${snapshot.screenTitle}" स्क्रीनवर आहात.`
          : `You are currently viewing "${snapshot.screenTitle}".`,
    suggestedNextAction: firstButton
      ? language === 'hi'
        ? `आगे बढ़ने के लिए "${firstButton}" बटन दबाएं।`
        : language === 'mr'
          ? `पुढे जाण्यासाठी "${firstButton}" बटण दाबा.`
          : `Tap "${firstButton}" to continue.`
      : language === 'hi'
        ? 'स्क्रीन पर मुख्य बटन खोजें या मार्गदर्शन शुरू करें।'
        : language === 'mr'
          ? 'स्क्रीनवरील मुख्य बटण पहा किंवा मार्गदर्शन सुरू करा.'
          : 'Look for the main action button or start a guided lesson.',
    confidence: snapshot.confidence,
    needsClarification: snapshot.confidence < 0.7,
    isFallback: true,
  };
}
