import { Platform } from 'react-native';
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
const REQUEST_TIMEOUT_MS = 6500;

function getCandidateBaseUrls(): string[] {
  const urls: string[] = [];
  if (API_BASE_URL) urls.push(API_BASE_URL);
  if (Platform.OS === 'web' && !urls.includes('http://localhost:8787')) {
    urls.push('http://localhost:8787');
  }
  return urls;
}

async function callBackendAI(
  payload: AIRequestPayload,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<unknown | null> {
  const urls = getCandidateBaseUrls();
  if (urls.length === 0) return null;

  for (const baseUrl of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl}/api/ai/${payload.operation}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: payload.language,
          input: payload.input,
        }),
        signal: controller.signal,
      });
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Try next candidate URL
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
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

export interface ScreenContextSummary {
  screenTitle: string;
  visibleText: string[];
  detectedButtons: string[];
}

export async function sendVoiceAudioToAI(
  audioBase64: string,
  mimeType: string,
  language: SupportedLanguage,
  options?: {
    userName?: string;
    recentConversation?: ConversationTurn[];
    screenContext?: ScreenContextSummary | null;
  }
): Promise<VoiceAudioResponse> {
  const urls = getCandidateBaseUrls();
  if (urls.length === 0) {
    return { ok: false, errorDetail: 'EXPO_PUBLIC_API_URL is empty' };
  }

  let lastError = 'Unknown network error';
  for (const baseUrl of urls) {
    const targetUrl = `${baseUrl}/api/ai/voice`;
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
          screenContext: options?.screenContext ?? null,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = `Backend ${targetUrl} returned HTTP ${response.status}: ${errText.slice(0, 140)}`;
        continue;
      }
      const raw = (await response.json()) as Record<string, unknown>;
      if (typeof raw.replyText !== 'string' || !raw.replyText.trim()) {
        lastError = `Invalid JSON from ${targetUrl}`;
        continue;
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
      lastError = `Failed calling ${targetUrl}: ${msg}`;
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, errorDetail: lastError };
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
    screenContext?: ScreenContextSummary | null;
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
      screenContext: options?.screenContext ?? undefined,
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

  // Grocery / Zepto / Ordering
  if (/(zepto|blinkit|instamart|grocery|order|sabzi|milk|kirana|मंगाना|ऑर्डर|किराणा)/.test(q)) {
    return {
      intent: 'general_question',
      confidence: 0.88,
      needsClarification: false,
      isFallback: true,
      replyText:
        language === 'hi'
          ? 'बिल्कुल, आराम से समय लीजिए। ज़ेप्टो (Zepto) खोलने के लिए अपने फ़ोन पर बैंगनी रंग का आइकन ढूँढें जिस पर सफ़ेद अक्षरों में "zepto" लिखा है। सबसे ऊपर सर्च (आवर्धक लेंस) दबाकर अपनी ज़रूरत का सामान लिखें। कोई जल्दी नहीं है, मैं यहीं हूँ।'
          : language === 'mr'
            ? 'अजिबात घाई करू नका, आरामात वेळ घ्या. झेप्टो (Zepto) उघडण्यासाठी तुमच्या फोनवर जांभळ्या रंगाचे आयकॉन पहा ज्यावर पांढऱ्या अक्षरांत "zepto" लिहिलेले आहे. वरच्या बाजूला भिंगाचे (Search) चिन्ह दाबून हवी असलेली वस्तू शोधा. मी तुमच्या सोबतच आहे.'
            : 'Take all the time you need—I am right here with you. To place an order on Zepto, look for the purple square icon with white "zepto" letters on your phone. Once it opens, tap the magnifying-glass search bar near the top to type what you need.',
    };
  }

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
          ? 'बिल्कुल, आप आराम से अपना समय लीजिए। मैं आपके साथ हूँ। चलिए शांत मन से, एक-एक कदम बिजली का बिल भरना सीखते हैं।'
          : language === 'mr'
            ? 'अजिबात काळजी करू नका, आरामात वेळ घ्या. मी तुमच्या सोबत आहे. चला शांतपणे एक-एक पायरीने वीज बिल भरायला शिकूया.'
            : 'Please take your time—there is no rush at all. I am right beside you, and we will go through your electricity bill together, one gentle step at a time.',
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

const GOAL_STOP_WORDS = new Set([
  'i', 'want', 'to', 'find', 'my', 'the', 'a', 'an', 'app', 'open', 'please', 'help',
  'me', 'for', 'on', 'in', 'go', 'see', 'where', 'is', 'need', 'click', 'tap',
]);

function extractGoalKeywords(goal?: string | null): string[] {
  if (!goal) return [];
  return goal
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !GOAL_STOP_WORDS.has(w));
}

function findGoalMatches(items: string[], keywords: string[]): string[] {
  if (keywords.length === 0) return [];
  const scored: Array<{ item: string; score: number }> = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    const norm = clean.toLowerCase().replace(/\s+/g, '');
    let score = 0;
    for (const kw of keywords) {
      if (norm.includes(kw) || (kw.length >= 4 && norm.includes(kw.slice(0, 4)))) {
        score += 1;
      }
    }
    if (score > 0) scored.push({ item: clean, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.item);
}

export async function interpretScreenWithAI(
  snapshot: ScreenStateSnapshot,
  language: SupportedLanguage,
  options?: {
    userGoal?: string | null;
    previousExpectedAction?: string | null;
    previousScreenTitle?: string | null;
  }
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
      stepStatus: 'neutral',
      confidence: 1.0,
      needsClarification: false,
      isFallback: true,
    };
  }

  const keywords = extractGoalKeywords(options?.userGoal);
  const allLabels = [
    ...snapshot.interactiveElements,
    ...snapshot.detectedButtons,
    ...snapshot.visibleText,
  ];
  const goalMatches = findGoalMatches(allLabels, keywords).slice(0, 8);

  const visiblePriority = Array.from(
    new Set([...goalMatches, ...snapshot.visibleText])
  ).slice(0, 50);
  const interactivePriority = Array.from(
    new Set([...goalMatches, ...snapshot.interactiveElements])
  ).slice(0, 40);

  const remote = await callBackendAI(
    {
      operation: 'interpretScreenState',
      language,
      input: {
        userGoal: options?.userGoal || null,
        goalMatches,
        previousExpectedAction: options?.previousExpectedAction || null,
        previousScreenTitle: options?.previousScreenTitle || null,
        packageName: snapshot.packageName,
        screenTitle: snapshot.screenTitle,
        visibleText: visiblePriority,
        interactiveElements: interactivePriority,
        detectedButtons: snapshot.detectedButtons.slice(0, 20),
        inputFields: snapshot.inputFields.slice(0, 8),
        workflowState: snapshot.workflowState,
        confidence: snapshot.confidence,
      },
    },
    4500
  );

  if (remote && typeof remote === 'object') {
    const obj = remote as Record<string, unknown>;
    if (typeof obj.summary === 'string' && typeof obj.suggestedNextAction === 'string') {
      const rawStatus = obj.stepStatus;
      const stepStatus =
        rawStatus === 'on_track' ||
        rawStatus === 'wrong_step' ||
        rawStatus === 'completed' ||
        rawStatus === 'neutral'
          ? rawStatus
          : 'neutral';
      const feedback =
        typeof obj.feedback === 'string' && obj.feedback.trim() ? obj.feedback.trim() : undefined;
      const targetLabel =
        typeof obj.targetLabel === 'string' && obj.targetLabel.trim()
          ? obj.targetLabel.trim()
          : goalMatches[0];
      return {
        summary: obj.summary,
        suggestedNextAction: obj.suggestedNextAction,
        stepStatus,
        feedback,
        targetLabel,
        confidence: snapshot.confidence,
        needsClarification: snapshot.confidence < 0.7,
        isFallback: false,
      };
    }
  }

  if (goalMatches.length > 0) {
    const match = goalMatches[0];
    return {
      summary:
        language === 'hi'
          ? `"${match}" आपकी स्क्रीन पर दिख रहा है।`
          : language === 'mr'
            ? `"${match}" तुमच्या स्क्रीनवर दिसत आहे.`
            : `"${match}" is right there on your screen.`,
      suggestedNextAction:
        language === 'hi'
          ? `खोलने के लिए "${match}" दबाएं।`
          : language === 'mr'
            ? `उघडण्यासाठी "${match}" वर दाबा.`
            : `Tap "${match}" to open it.`,
      stepStatus: 'on_track',
      feedback:
        language === 'hi'
          ? 'मिल गया!'
          : language === 'mr'
            ? 'सापडले!'
            : 'Found it!',
      targetLabel: match,
      confidence: snapshot.confidence,
      needsClarification: false,
      isFallback: true,
    };
  }

  const firstButton = snapshot.detectedButtons[0];
  const allButtons = snapshot.detectedButtons.slice(0, 4).join(', ');
  const appHint = snapshot.packageName.toLowerCase().includes('zepto')
    ? ' (purple Zepto shopping app)'
    : '';
  return {
    summary:
      language === 'hi'
        ? `आप अभी "${snapshot.screenTitle}"${appHint} स्क्रीन पर हैं।${allButtons ? ` यहाँ ये बटन दिख रहे हैं: ${allButtons}।` : ''} आराम से देखिए, कोई जल्दी नहीं है।`
        : language === 'mr'
          ? `तुम्ही सध्या "${snapshot.screenTitle}"${appHint} स्क्रीनवर आहात.${allButtons ? ` येथे ही बटणे दिसत आहेत: ${allButtons}.` : ''} आरामात पहा, अजिबात घाई नाही.`
          : `You are on the "${snapshot.screenTitle}"${appHint} screen.${allButtons ? ` I can see these buttons: ${allButtons}.` : ''} Take all the time you need.`,
    suggestedNextAction: firstButton
      ? language === 'hi'
        ? `जब आप तैयार हों, तब "${firstButton}" बटन दबाएं।`
        : language === 'mr'
          ? `तुम्ही तयार असाल तेव्हा "${firstButton}" बटण दाबा.`
          : `Whenever you are ready, gently tap "${firstButton}".`
      : language === 'hi'
        ? 'आराम से स्क्रीन पर मुख्य बटन देखें, मैं यहीं प्रतीक्षा कर रहा हूँ।'
        : language === 'mr'
          ? 'स्क्रीनवर मुख्य बटण आरामात पहा, मी येथेच थांबलो आहे.'
          : 'Look calmly for the main button on your screen—I am waiting patiently right here.',
    stepStatus: 'neutral',
    targetLabel: firstButton,
    confidence: snapshot.confidence,
    needsClarification: snapshot.confidence < 0.7,
    isFallback: true,
  };
}

export async function interpretScreenImageWithAI(
  imageBase64: string,
  mimeType: string,
  language: SupportedLanguage,
  options?: {
    userGoal?: string | null;
    previousExpectedAction?: string | null;
  }
): Promise<(InterpretScreenResult & { isSensitiveScreen?: boolean; screenTitle?: string }) | null> {
  const urls = getCandidateBaseUrls();
  for (const baseUrl of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(`${baseUrl}/api/ai/interpretScreenImage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          language,
          userGoal: options?.userGoal || null,
          previousExpectedAction: options?.previousExpectedAction || null,
        }),
        signal: controller.signal,
      });
      if (!response.ok) continue;
      const obj = (await response.json()) as Record<string, unknown>;
      if (typeof obj.summary === 'string' && typeof obj.suggestedNextAction === 'string') {
        const rawStatus = obj.stepStatus;
        const stepStatus =
          rawStatus === 'on_track' ||
          rawStatus === 'wrong_step' ||
          rawStatus === 'completed' ||
          rawStatus === 'neutral'
            ? rawStatus
            : 'neutral';
        return {
          summary: obj.summary,
          suggestedNextAction: obj.suggestedNextAction,
          stepStatus,
          feedback:
            typeof obj.feedback === 'string' && obj.feedback.trim()
              ? obj.feedback.trim()
              : undefined,
          targetLabel:
            typeof obj.targetLabel === 'string' && obj.targetLabel.trim()
              ? obj.targetLabel.trim()
              : undefined,
          isSensitiveScreen: Boolean(obj.isSensitiveScreen),
          screenTitle:
            typeof obj.screenTitle === 'string' && obj.screenTitle.trim()
              ? obj.screenTitle.trim()
              : undefined,
          confidence: 0.9,
          needsClarification: false,
          isFallback: false,
        };
      }
    } catch {
      // Try next URL
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
