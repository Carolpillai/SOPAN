import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { setAudioModeAsync } from 'expo-audio';
import { getLocales } from 'expo-localization';
import { getDictionary, pickLang, SupportedLanguage, TranslationDictionary } from '@/i18n';
import {
  clearAllSecureItems,
  getOrCreateLocalUserId,
} from '@/storage/secureStorage';
import {
  deleteAllLocalData,
  loadUserProfile,
  saveUserProfile,
} from '@/storage/database';
import { interpretScreenImageWithAI, interpretScreenWithAI } from '@/services/ai/orchestrator';
import { ScreenStepStatus } from '@/services/ai/types';
import { webScreenShare } from '@/services/screen/webScreenShare';
import { speechService } from '@/services/speech/speechService';
import { ScreenStateSnapshot } from '@/services/workflow/types';
import { SopanEngineStatus, SopanScreenEngine } from '../../modules/sopan-screen-engine';
import { AccessibilitySettings, SessionMode, UserProfile } from '@/types/domain';
import { getScaledFontSize } from '@/theme/tokens';

function detectInitialLanguage(): SupportedLanguage {
  try {
    const locales = getLocales();
    const code = locales[0]?.languageCode?.toLowerCase();
    if (code === 'hi') return 'hi';
    if (code === 'mr') return 'mr';
  } catch {
    // Default to English if localization is unavailable
  }
  return 'en';
}

function createDefaultProfile(userId: string): UserProfile {
  const now = new Date().toISOString();
  return {
    userId,
    preferredName: '',
    language: detectInitialLanguage(),
    preferredMode: 'learn',
    accessibility: {
      fontSize: 'large',
      highContrast: false,
      reducedMotion: false,
      voiceOutputEnabled: true,
      speechRate: 0.9,
    },
    onboardingCompleted: false,
    consentScreenAccess: false,
    consentAnalyticsSync: false,
    consentResearch: false,
    createdAt: now,
    updatedAt: now,
  };
}

function isIgnoredOwnOrDevScreen(snap: ScreenStateSnapshot): boolean {
  if (snap.source !== 'accessibility') return false;
  const pkg = snap.packageName.toLowerCase();
  if (pkg === 'com.sopan.companion') return true;
  if (
    pkg.includes('inputmethod') ||
    pkg.includes('honeyboard') ||
    pkg.includes('swiftkey') ||
    pkg.includes('gboard') ||
    pkg.includes('latinime')
  ) {
    return true;
  }
  if (snap.screenTitle.trim().toLowerCase() === 'tools') return true;
  return snap.detectedButtons.some((btn) =>
    [
      'Stop Screen Guidance',
      'Start Screen Guidance',
      'Stop Screen Share',
      'Start Screen Share',
      'Try Safe Practice Screen',
    ].includes(btn)
  );
}

function buildScreenSignature(snap: ScreenStateSnapshot): string {
  return [
    snap.packageName,
    snap.screenTitle,
    snap.workflowState,
    snap.detectedButtons.slice(0, 8).join(','),
    snap.interactiveElements.slice(0, 25).join(','),
    snap.visibleText.length,
    snap.visibleText.slice(0, 20).join(','),
  ].join('|');
}

export interface ScreenInterpretation {
  summary: string;
  suggestedNextAction: string;
  stepStatus?: ScreenStepStatus;
  feedback?: string;
  targetLabel?: string;
}

interface SopanContextValue {
  profile: UserProfile | null;
  isReady: boolean;
  language: SupportedLanguage;
  t: TranslationDictionary;
  scaledFont: (base: number) => number;
  screenStatus: SopanEngineStatus | null;
  isScreenGuidanceActive: boolean;
  screenGoal: string | null;
  setScreenGoal: (goal: string | null) => void;
  webScreenPreviewUrl: string | null;
  latestScreenSnapshot: ScreenStateSnapshot | null;
  latestScreenInterpretation: ScreenInterpretation | null;
  refreshScreenStatus: () => Promise<SopanEngineStatus>;
  startScreenGuidance: (initialGoal?: string) => Promise<boolean>;
  stopScreenGuidance: () => Promise<void>;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  setPreferredName: (name: string) => Promise<void>;
  setPreferredMode: (mode: SessionMode) => Promise<void>;
  updateAccessibility: (partial: Partial<AccessibilitySettings>) => Promise<void>;
  updateConsent: (partial: {
    consentScreenAccess?: boolean;
    consentAnalyticsSync?: boolean;
    consentResearch?: boolean;
  }) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetAllData: () => Promise<void>;
}

const SopanContext = createContext<SopanContextValue | null>(null);

export function SopanProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [screenStatus, setScreenStatus] = useState<SopanEngineStatus | null>(null);
  const [isScreenGuidanceActive, setIsScreenGuidanceActive] = useState(false);
  const [screenGoal, setScreenGoalState] = useState<string | null>(null);
  const [webScreenPreviewUrl, setWebScreenPreviewUrl] = useState<string | null>(null);
  const [latestScreenSnapshot, setLatestScreenSnapshot] = useState<ScreenStateSnapshot | null>(null);
  const [latestScreenInterpretation, setLatestScreenInterpretation] =
    useState<ScreenInterpretation | null>(null);

  const profileRef = useRef<UserProfile | null>(null);
  profileRef.current = profile;

  const screenGoalRef = useRef<string | null>(null);
  screenGoalRef.current = screenGoal;

  const previousGuidanceRef = useRef<{ expectedAction: string; screenTitle: string } | null>(null);
  const lastSignatureRef = useRef<string>('');
  const latestRequestIdRef = useRef<number>(0);
  const isAnalyzingRef = useRef<boolean>(false);
  const pendingSnapRef = useRef<ScreenStateSnapshot | null>(null);
  const lastSpokenLineRef = useRef<string>('');
  const lastSpokenAtRef = useRef<number>(0);

  const setScreenGoal = useCallback((goal: string | null) => {
    const cleaned = goal?.trim() || null;
    screenGoalRef.current = cleaned;
    setScreenGoalState(cleaned);
    lastSignatureRef.current = '';
    previousGuidanceRef.current = null;
    if (cleaned) {
      const activeLang: SupportedLanguage = profileRef.current?.language ?? 'en';
      void SopanScreenEngine.updateOverlayGuide(
        pickLang(activeLang, {
          en: `Open your screen — looking for ${cleaned}`,
          hi: `स्क्रीन पर जाएं — ${cleaned} खोज रहे हैं`,
          mr: `स्क्रीनवर जा — ${cleaned} शोधत आहे`,
        }),
        'neutral',
        null,
        cleaned
      );
    }
  }, []);

  const refreshScreenStatus = useCallback(async (): Promise<SopanEngineStatus> => {
    const s = await SopanScreenEngine.getStatus();
    setScreenStatus(s);
    setIsScreenGuidanceActive(s.isObserving);
    return s;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const existing = await loadUserProfile();
        if (existing) {
          if (mounted) setProfile(existing);
        } else {
          const userId = await getOrCreateLocalUserId();
          const fresh = createDefaultProfile(userId);
          await saveUserProfile(fresh);
          if (mounted) setProfile(fresh);
        }
        await refreshScreenStatus();
      } finally {
        if (mounted) setIsReady(true);
      }
    })();

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshScreenStatus();
      }
    });

    return () => {
      mounted = false;
      appSub.remove();
    };
  }, [refreshScreenStatus]);

  const processScreenSnapshot = useCallback(async (nextSnap: ScreenStateSnapshot) => {
    if (isIgnoredOwnOrDevScreen(nextSnap)) {
      return;
    }

    const signature = buildScreenSignature(nextSnap);
    if (signature === lastSignatureRef.current) {
      return;
    }

    if (isAnalyzingRef.current) {
      pendingSnapRef.current = nextSnap;
      return;
    }

    isAnalyzingRef.current = true;
    lastSignatureRef.current = signature;
    const reqId = ++latestRequestIdRef.current;

    // Immediately update visible snapshot, clear stale interpretation & old highlight box
    setLatestScreenSnapshot(nextSnap);
    setLatestScreenInterpretation(null);

    const activeProfile = profileRef.current;
    const activeLang: SupportedLanguage = activeProfile?.language ?? 'en';

    void SopanScreenEngine.updateOverlayGuide(
      pickLang(activeLang, {
        en: 'Reading screen…',
        hi: 'स्क्रीन देख रहे हैं…',
        mr: 'स्क्रीन पाहत आहे…',
      }),
      'neutral',
      null,
      screenGoalRef.current
    );

    try {
      const ai = await interpretScreenWithAI(nextSnap, activeLang, {
        userGoal: screenGoalRef.current,
        previousExpectedAction: previousGuidanceRef.current?.expectedAction ?? null,
        previousScreenTitle: previousGuidanceRef.current?.screenTitle ?? null,
      });

      // Ignore stale response if screen already changed again or guidance stopped
      if (reqId !== latestRequestIdRef.current) {
        return;
      }

      previousGuidanceRef.current = {
        expectedAction: ai.suggestedNextAction,
        screenTitle: nextSnap.screenTitle,
      };

      setLatestScreenInterpretation({
        summary: ai.summary,
        suggestedNextAction: ai.suggestedNextAction,
        stepStatus: ai.stepStatus,
        feedback: ai.feedback,
        targetLabel: ai.targetLabel,
      });

      const overlayText = ai.feedback
        ? `${ai.feedback} ${ai.suggestedNextAction}`
        : ai.suggestedNextAction;
      void SopanScreenEngine.updateOverlayGuide(
        overlayText,
        ai.stepStatus ?? 'neutral',
        ai.targetLabel ?? null,
        screenGoalRef.current
      );

      const voiceEnabled = activeProfile?.accessibility.voiceOutputEnabled ?? true;
      if (voiceEnabled) {
        const spokenLine = ai.feedback
          ? `${ai.feedback} ${ai.suggestedNextAction}`
          : `${ai.summary} ${ai.suggestedNextAction}`;
        const now = Date.now();
        if (
          spokenLine.trim() &&
          (spokenLine !== lastSpokenLineRef.current || now - lastSpokenAtRef.current > 5000)
        ) {
          lastSpokenLineRef.current = spokenLine;
          lastSpokenAtRef.current = now;
          void speechService.speak(spokenLine, {
            language: activeLang,
            rate: activeProfile?.accessibility.speechRate ?? 0.9,
          });
        }
      }
    } finally {
      isAnalyzingRef.current = false;
      const queued = pendingSnapRef.current;
      if (queued) {
        pendingSnapRef.current = null;
        void processScreenSnapshot(queued);
      }
    }
  }, []);

  // Listen to immediate Accessibility events AND poll while Screen Share is ON (Android & Web)
  useEffect(() => {
    if (!isScreenGuidanceActive) {
      return;
    }

    if (Platform.OS === 'web') {
      let cancelled = false;
      const analyzeWebFrame = async () => {
        if (cancelled || !webScreenShare.isActive()) return;
        const frame = webScreenShare.captureFrame();
        if (!frame) return;
        setWebScreenPreviewUrl(frame.dataUrl);
        if (frame.signature === lastSignatureRef.current) return;
        lastSignatureRef.current = frame.signature;
        const reqId = ++latestRequestIdRef.current;

        const activeProfile = profileRef.current;
        const activeLang: SupportedLanguage = activeProfile?.language ?? 'en';
        const ai = await interpretScreenImageWithAI(
          frame.base64,
          frame.mimeType,
          activeLang,
          {
            userGoal: screenGoalRef.current,
            previousExpectedAction: previousGuidanceRef.current?.expectedAction ?? null,
          }
        );
        if (cancelled || reqId !== latestRequestIdRef.current || !ai) return;

        setLatestScreenSnapshot({
          packageName: 'web.screen.share',
          screenTitle: ai.screenTitle || 'Laptop Screen',
          visibleText: [],
          interactiveElements: [],
          detectedButtons: ai.targetLabel ? [ai.targetLabel] : [],
          inputFields: [],
          workflowState: 'GENERIC_SCREEN',
          confidence: ai.confidence,
          isSensitiveScreen: Boolean(ai.isSensitiveScreen),
          source: 'ocr',
        });

        previousGuidanceRef.current = {
          expectedAction: ai.suggestedNextAction,
          screenTitle: ai.screenTitle || 'Laptop Screen',
        };

        setLatestScreenInterpretation({
          summary: ai.summary,
          suggestedNextAction: ai.suggestedNextAction,
          stepStatus: ai.stepStatus,
          feedback: ai.feedback,
          targetLabel: ai.targetLabel,
        });

        if (activeProfile?.accessibility.voiceOutputEnabled ?? true) {
          const spokenLine = ai.feedback
            ? `${ai.feedback} ${ai.suggestedNextAction}`
            : `${ai.summary} ${ai.suggestedNextAction}`;
          void speechService.speak(spokenLine, {
            language: activeLang,
            rate: activeProfile?.accessibility.speechRate ?? 0.9,
          });
        }
      };

      const initialTimer = setTimeout(() => {
        void analyzeWebFrame();
      }, 600);
      const interval = setInterval(() => {
        void analyzeWebFrame();
      }, 3200);

      return () => {
        cancelled = true;
        clearTimeout(initialTimer);
        clearInterval(interval);
      };
    }

    // Dispatch immediately on native Accessibility events without setTimeout
    // because Android pauses JS Choreographer timers while SOPAN is in the background.
    const sub = SopanScreenEngine.addScreenStateListener((nextSnap) => {
      if (isIgnoredOwnOrDevScreen(nextSnap)) return;
      void processScreenSnapshot(nextSnap);
    });

    const stopSub = SopanScreenEngine.addGuidanceStoppedListener(() => {
      setIsScreenGuidanceActive(false);
      screenGoalRef.current = null;
      setScreenGoalState(null);
      previousGuidanceRef.current = null;
      pendingSnapRef.current = null;
      isAnalyzingRef.current = false;
      setLatestScreenInterpretation(null);
      setLatestScreenSnapshot(null);
      lastSignatureRef.current = '';
      latestRequestIdRef.current++;
      void speechService.stop();
    });

    const pollNow = async () => {
      const snap = await SopanScreenEngine.getCurrentScreenState();
      if (snap) {
        await processScreenSnapshot(snap);
      }
    };

    const interval = setInterval(() => {
      void pollNow();
    }, 2000);

    return () => {
      clearInterval(interval);
      sub.remove();
      stopSub.remove();
    };
  }, [isScreenGuidanceActive, processScreenSnapshot]);

  const stopScreenGuidance = useCallback(async () => {
    if (Platform.OS === 'web') {
      webScreenShare.stop();
      setWebScreenPreviewUrl(null);
    }
    await SopanScreenEngine.hideOverlayGuide();
    await SopanScreenEngine.stopGuidance();
    setIsScreenGuidanceActive(false);
    screenGoalRef.current = null;
    setScreenGoalState(null);
    previousGuidanceRef.current = null;
    setLatestScreenInterpretation(null);
    setLatestScreenSnapshot(null);
    lastSignatureRef.current = '';
    latestRequestIdRef.current++;
    await refreshScreenStatus();
    await speechService.stop();
    const activeProfile = profileRef.current;
    const activeLang: SupportedLanguage = activeProfile?.language ?? 'en';
    if (activeProfile?.accessibility.voiceOutputEnabled ?? true) {
      void speechService.speak(
        pickLang(activeLang, {
          en: 'Screen share off.',
          hi: 'स्क्रीन शेयर बंद कर दिया गया है।',
          mr: 'स्क्रीन शेअर बंद केले आहे.',
        }),
        {
          language: activeLang,
          rate: activeProfile?.accessibility.speechRate ?? 0.9,
        }
      );
    }
  }, [refreshScreenStatus]);

  const startScreenGuidance = useCallback(
    async (initialGoal?: string): Promise<boolean> => {
      const cleanedGoal = initialGoal?.trim() || null;
      lastSignatureRef.current = '';
      lastSpokenLineRef.current = '';
      lastSpokenAtRef.current = 0;
      previousGuidanceRef.current = null;
      screenGoalRef.current = cleanedGoal;
      setScreenGoalState(cleanedGoal);

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      } else {
        const started = await webScreenShare.start(() => {
          void stopScreenGuidance();
        });
        if (!started) {
          return false;
        }
      }

      await SopanScreenEngine.startGuidance();
      setIsScreenGuidanceActive(true);
      await refreshScreenStatus();
      const activeProfile = profileRef.current;
      const activeLang: SupportedLanguage = activeProfile?.language ?? 'en';
      if (activeProfile?.accessibility.voiceOutputEnabled ?? true) {
        const promptText = cleanedGoal
          ? pickLang(activeLang, {
              en: `Screen share is on. I will guide you for ${cleanedGoal} and tell you if each step is right or wrong.`,
              hi: `स्क्रीन शेयर चालू है। अब कोई भी ऐप खोलें, मैं ${cleanedGoal} में मदद करूंगा और बताऊंगा कि कदम सही है या गलत।`,
              mr: `स्क्रीन शेअर सुरू आहे। आता कोणतेही अ‍ॅप उघडा, मी ${cleanedGoal} साठी मदत करेन आणि पायरी बरोबर आहे की चूक ते सांगेन.`,
            })
          : pickLang(activeLang, {
              en: 'Screen share is on! What do you want to do? Tell me by mic or pick an option.',
              hi: 'स्क्रीन शेयर चालू है! बताइए आप क्या करना चाहते हैं? माइक से बोलें या लिखें।',
              mr: 'स्क्रीन शेअर सुरू आहे! तुम्हाला काय करायचे आहे? माइकने सांगा किंवा लिहा.',
            });
        void speechService.speak(promptText, {
          language: activeLang,
          rate: activeProfile?.accessibility.speechRate ?? 0.9,
        });
      }
      void SopanScreenEngine.updateOverlayGuide(
        cleanedGoal
          ? pickLang(activeLang, {
              en: `Open any app — guiding for ${cleanedGoal}`,
              hi: `कोई ऐप खोलें — ${cleanedGoal}`,
              mr: `कोणतेही अ‍ॅप उघडा — ${cleanedGoal}`,
            })
          : pickLang(activeLang, {
              en: 'Screen share on — open any app',
              hi: 'स्क्रीन शेयर चालू है — कोई ऐप खोलें',
              mr: 'स्क्रीन शेअर सुरू आहे — कोणतेही अ‍ॅप उघडा',
            }),
        'neutral',
        null,
        cleanedGoal
      );
      return true;
    },
    [refreshScreenStatus, stopScreenGuidance]
  );

  const persistUpdate = useCallback(async (updater: (prev: UserProfile) => UserProfile) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      void saveUserProfile(next);
      return next;
    });
  }, []);

  const setLanguage = useCallback(
    async (language: SupportedLanguage) => {
      await persistUpdate((prev) => ({ ...prev, language }));
    },
    [persistUpdate]
  );

  const setPreferredName = useCallback(
    async (preferredName: string) => {
      await persistUpdate((prev) => ({ ...prev, preferredName: preferredName.trim() }));
    },
    [persistUpdate]
  );

  const setPreferredMode = useCallback(
    async (preferredMode: SessionMode) => {
      await persistUpdate((prev) => ({ ...prev, preferredMode }));
    },
    [persistUpdate]
  );

  const updateAccessibility = useCallback(
    async (partial: Partial<AccessibilitySettings>) => {
      await persistUpdate((prev) => ({
        ...prev,
        accessibility: { ...prev.accessibility, ...partial },
      }));
    },
    [persistUpdate]
  );

  const updateConsent = useCallback(
    async (partial: {
      consentScreenAccess?: boolean;
      consentAnalyticsSync?: boolean;
      consentResearch?: boolean;
    }) => {
      await persistUpdate((prev) => ({ ...prev, ...partial }));
    },
    [persistUpdate]
  );

  const completeOnboarding = useCallback(async () => {
    await persistUpdate((prev) => ({ ...prev, onboardingCompleted: true }));
  }, [persistUpdate]);

  const resetAllData = useCallback(async () => {
    await deleteAllLocalData();
    await clearAllSecureItems();
    const userId = await getOrCreateLocalUserId();
    const fresh = createDefaultProfile(userId);
    await saveUserProfile(fresh);
    setProfile(fresh);
  }, []);

  const language: SupportedLanguage = profile?.language ?? 'en';
  const t = useMemo(() => getDictionary(language), [language]);
  const fontPreset = profile?.accessibility.fontSize ?? 'large';
  const scaledFont = useCallback((base: number) => getScaledFontSize(base, fontPreset), [fontPreset]);

  const value = useMemo<SopanContextValue>(
    () => ({
      profile,
      isReady,
      language,
      t,
      scaledFont,
      screenStatus,
      isScreenGuidanceActive,
      screenGoal,
      setScreenGoal,
      webScreenPreviewUrl,
      latestScreenSnapshot,
      latestScreenInterpretation,
      refreshScreenStatus,
      startScreenGuidance,
      stopScreenGuidance,
      setLanguage,
      setPreferredName,
      setPreferredMode,
      updateAccessibility,
      updateConsent,
      completeOnboarding,
      resetAllData,
    }),
    [
      profile,
      isReady,
      language,
      t,
      scaledFont,
      screenStatus,
      isScreenGuidanceActive,
      screenGoal,
      setScreenGoal,
      webScreenPreviewUrl,
      latestScreenSnapshot,
      latestScreenInterpretation,
      refreshScreenStatus,
      startScreenGuidance,
      stopScreenGuidance,
      setLanguage,
      setPreferredName,
      setPreferredMode,
      updateAccessibility,
      updateConsent,
      completeOnboarding,
      resetAllData,
    ]
  );

  return <SopanContext.Provider value={value}>{children}</SopanContext.Provider>;
}

export function useSopan(): SopanContextValue {
  const ctx = useContext(SopanContext);
  if (!ctx) {
    throw new Error('useSopan must be used inside SopanProvider');
  }
  return ctx;
}
