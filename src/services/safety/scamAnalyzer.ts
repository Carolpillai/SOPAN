import { SupportedLanguage } from '@/i18n';
import { SafetyEvent, SafetyRiskLevel } from '@/types/domain';
import { saveSafetyEvent } from '@/storage/database';

export interface ScamAnalysisResult {
  riskLevel: SafetyRiskLevel;
  score: number; // 0-100
  indicators: string[];
  explanation: string;
  recommendedAction: string;
  containsSensitiveDataWarning: boolean;
}

interface RuleMatch {
  id: string;
  weight: number;
  pattern: RegExp;
  label: Record<SupportedLanguage, string>;
}

const SCAM_RULES: RuleMatch[] = [
  {
    id: 'otp_request',
    weight: 45,
    pattern: /\b(otp|one time password|pin|upi pin|cvv|mpin|atm pin)\b/i,
    label: {
      en: 'Asks for OTP, PIN, or CVV — banks never ask for these.',
      hi: 'OTP, PIN या CVV मांगा गया है — बैंक कभी यह नहीं मांगते।',
      mr: 'OTP, PIN किंवा CVV मागितला आहे — बँका कधीही हे मागत नाहीत.',
    },
  },
  {
    id: 'remote_access',
    weight: 50,
    pattern: /\b(anydesk|teamviewer|quicksupport|rustdesk|screen share|remote access)\b/i,
    label: {
      en: 'Mentions remote-access app (AnyDesk/TeamViewer) — scammers use these to control phones.',
      hi: 'रिमोट-एक्सेस ऐप (AnyDesk/TeamViewer) का ज़िक्र — ठग इससे फ़ोन पर नियंत्रण कर लेते हैं।',
      mr: 'रिमोट-अ‍ॅक्सेस अ‍ॅप (AnyDesk/TeamViewer) चा उल्लेख — फसवणूक करणारे याने फोन ताब्यात घेतात.',
    },
  },
  {
    id: 'apk_attachment',
    weight: 50,
    pattern: /\.apk\b|install\s+app\s+from\s+link/i,
    label: {
      en: 'Contains or asks to install an ".apk" file — dangerous outside Google Play Store.',
      hi: '".apk" फ़ाइल इंस्टॉल करने को कहा गया है — यह बहुत खतरनाक हो सकता है।',
      mr: '".apk" फाइल इन्स्टॉल करण्यास सांगितले आहे — हे अत्यंत धोकादायक असू शकते.',
    },
  },
  {
    id: 'urgency_account_block',
    weight: 30,
    pattern: /\b(kyc|account.*block|suspend|disconnect|electricity.*cut|power.*cut|24 hours|immediately|urgent)\b/i,
    label: {
      en: 'Creates fake urgency (KYC block, electricity disconnection, or immediate suspension).',
      hi: 'झूठी जल्दी (KYC बंद, बिजली कटना या खाता बंद होना) दिखाकर डराया जा रहा है।',
      mr: 'खोटी घाई (KYC बंद, वीज कनेक्शन तोडणे किंवा खाते बंद) दाखवून भीती घातली जात आहे.',
    },
  },
  {
    id: 'suspicious_short_link',
    weight: 28,
    pattern: /(bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|t\.co|http:\/\/\d{1,3}\.\d{1,3})/i,
    label: {
      en: 'Contains a shortened or raw IP link that hides the real website.',
      hi: 'इसमें छोटा या संदिग्ध लिंक है जो असली वेबसाइट को छुपाता है।',
      mr: 'यामध्ये लहान किंवा संशयास्पद लिंक आहे जी खरी वेबसाइट लपवते.',
    },
  },
  {
    id: 'generic_url',
    weight: 18,
    pattern: /https?:\/\/[^\s]+/i,
    label: {
      en: 'Contains a web link — verify the official website before tapping.',
      hi: 'इसमें एक वेब लिंक है — दबाने से पहले आधिकारिक वेबसाइट की पुष्टि करें।',
      mr: 'यामध्ये वेब लिंक आहे — दाबण्यापूर्वी अधिकृत वेबसाइट तपासा.',
    },
  },
  {
    id: 'lottery_prize',
    weight: 35,
    pattern: /\b(lottery|prize|winner|won\s+rs|congratulations.*claim|kbc|cashback\s+claim)\b/i,
    label: {
      en: 'Promises an unexpected prize, lottery, or reward.',
      hi: 'अचानक लॉटरी, इनाम या कैशबैक का लालच दिया गया है।',
      mr: 'अचानक लॉटरी, बक्षीस किंवा कॅशबॅकचे आमिष दाखवले आहे.',
    },
  },
  {
    id: 'fake_support_number',
    weight: 25,
    pattern: /\b(call\s+customer\s+care|helpline\s+number|call\s+immediately\s+on)\b/i,
    label: {
      en: 'Asks you to call an unverified helpline number.',
      hi: 'किसी अनजान हेल्पलाइन नंबर पर कॉल करने के लिए कहा गया है।',
      mr: 'अनोळखी हेल्पलाइन नंबरवर कॉल करण्यास सांगितले आहे.',
    },
  },
];

/**
 * Deterministic scam analyzer. Never stores raw message text or sensitive digits in persistence.
 */
export function analyseMessageDeterministically(
  rawText: string,
  language: SupportedLanguage
): ScamAnalysisResult {
  const text = rawText.trim();
  const matched = SCAM_RULES.filter((rule) => rule.pattern.test(text));
  const score = Math.min(
    100,
    matched.reduce((acc, r) => acc + r.weight, 0)
  );

  const containsSensitiveDataWarning = /\b\d{4,6}\b/.test(text) && /\botp|pin\b/i.test(text);
  const indicators = matched.map((m) => m.label[language] ?? m.label.en);

  let riskLevel: SafetyRiskLevel = 'LOW_APPARENT_RISK';
  if (score >= 45) {
    riskLevel = 'HIGH_RISK';
  } else if (score >= 18) {
    riskLevel = 'NEEDS_ATTENTION';
  }

  const explanation = buildExplanation(riskLevel, indicators, language);
  const recommendedAction = buildRecommendation(riskLevel, language);

  return {
    riskLevel,
    score,
    indicators,
    explanation,
    recommendedAction,
    containsSensitiveDataWarning,
  };
}

function buildExplanation(
  level: SafetyRiskLevel,
  indicators: string[],
  lang: SupportedLanguage
): string {
  if (level === 'HIGH_RISK') {
    return lang === 'hi'
      ? `इस संदेश में धोखाधड़ी के गंभीर संकेत मिले हैं (${indicators.length} कारण)। इस पर भरोसा न करें।`
      : lang === 'mr'
        ? `या संदेशात फसवणुकीची गंभीर चिन्हे आढळली आहेत (${indicators.length} कारणे). यावर विश्वास ठेवू नका.`
        : `This message shows strong signs of a scam (${indicators.length} warning signs found). Do not trust it.`;
  }
  if (level === 'NEEDS_ATTENTION') {
    return lang === 'hi'
      ? 'इस संदेश में कुछ संदिग्ध बातें हैं। आगे बढ़ने से पहले जांच करें।'
      : lang === 'mr'
        ? 'या संदेशात काही संशयास्पद बाबी आहेत. पुढे जाण्यापूर्वी खात्री करा.'
        : 'This message has signs that need careful checking before you tap or reply.';
  }
  return lang === 'hi'
    ? 'तत्काल कोई बड़ा धोखाधड़ी संकेत नहीं मिला, लेकिन फिर भी सावधान रहें और कभी OTP या PIN साझा न करें।'
    : lang === 'mr'
      ? 'लगेच मोठा धोका दिसत नाही, तरीही सावध रहा आणि कधीही OTP किंवा PIN शेअर करू नका.'
      : 'No obvious scam patterns were detected, though no automated check can guarantee 100% safety.';
}

function buildRecommendation(level: SafetyRiskLevel, lang: SupportedLanguage): string {
  if (level === 'HIGH_RISK') {
    return lang === 'hi'
      ? 'किसी लिंक पर न दबाएं, कोई ऐप डाउनलोड न करें और संदेश हटा दें। संदेह हो तो अपने बैंक या विश्वसनीय परिवारजन को कॉल करें।'
      : lang === 'mr'
        ? 'कोणत्याही लिंकवर दाबू नका, कोणतेही अ‍ॅप डाउनलोड करू नका आणि संदेश डिलीट करा. शंका असल्यास बँकेला किंवा कुटुंबियांना फोन करा.'
        : 'Do NOT tap any link, do NOT call the number in the message, and do NOT share any OTP or PIN. Delete the message.';
  }
  if (level === 'NEEDS_ATTENTION') {
    return lang === 'hi'
      ? 'लिंक पर क्लिक करने के बजाय आधिकारिक ऐप खोलकर या परिवार के किसी सदस्य से पूछकर जांचें।'
      : lang === 'mr'
        ? 'लिंकवर क्लिक करण्याऐवजी अधिकृत अ‍ॅप उघडून किंवा कुटुंबातील सदस्याला विचारून खात्री करा.'
        : 'Instead of tapping links in messages, open the official app directly or ask a trusted family member.';
  }
  return lang === 'hi'
    ? 'यदि संदेश पैसे या खाते के बारे में है, तो पहले अपने विश्वसनीय व्यक्ति से पुष्टि करें।'
    : lang === 'mr'
      ? 'संदेश पैशांबद्दल किंवा खात्याबद्दल असल्यास, आधी विश्वासू व्यक्तीकडून खात्री करून घ्या.'
      : 'If the message asks for money or personal details, verify directly with the official organization.';
}

export async function recordSafetyCheckEvent(
  userId: string,
  result: ScamAnalysisResult
): Promise<SafetyEvent> {
  // Privacy rule: NEVER store raw message content or OTPs/PINs in SafetyEvent
  const event: SafetyEvent = {
    eventId: `saf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    riskLevel: result.riskLevel,
    eventType: 'message_analysis',
    indicators: result.indicators,
    explanation: result.explanation,
    createdAt: new Date().toISOString(),
  };
  await saveSafetyEvent(event);
  return event;
}
