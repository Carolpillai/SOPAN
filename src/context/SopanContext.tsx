import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getLocales } from 'expo-localization';
import { getDictionary, SupportedLanguage, TranslationDictionary } from '@/i18n';
import {
  clearAllSecureItems,
  getOrCreateLocalUserId,
} from '@/storage/secureStorage';
import {
  deleteAllLocalData,
  loadUserProfile,
  saveUserProfile,
} from '@/storage/database';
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

interface SopanContextValue {
  profile: UserProfile | null;
  isReady: boolean;
  language: SupportedLanguage;
  t: TranslationDictionary;
  scaledFont: (base: number) => number;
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
      } finally {
        if (mounted) setIsReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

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
