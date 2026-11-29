import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { ScreenStateSnapshot } from '@/services/workflow/types';

export interface SopanEngineStatus {
  nativeModuleAvailable: boolean;
  accessibilityEnabled: boolean;
  isObserving: boolean;
  ocrAvailable: boolean;
  platform: string;
}

interface NativeSopanModule {
  getStatus(): Promise<SopanEngineStatus>;
  isAccessibilityEnabled(): Promise<boolean>;
  requestAccessibilityPermission(): Promise<boolean>;
  startGuidance(): Promise<boolean>;
  stopGuidance(): Promise<boolean>;
  getCurrentScreenState(): Promise<ScreenStateSnapshot | null>;
  addListener?: (eventName: string, cb: (event: ScreenStateSnapshot) => void) => { remove: () => void };
}

const SENSITIVE_BANKING_PACKAGES = [
  'com.sbi.',
  'com.hdfc.',
  'com.icici.',
  'com.axis.',
  'com.phonepe.',
  'net.one97.paytm',
  'com.google.android.apps.nbu.paisa.user',
  'in.org.npci.upiapp',
  'com.csam.icici.bank.imobile',
];

export function isSensitiveBankingPackage(packageName: string): boolean {
  const lower = packageName.toLowerCase();
  return SENSITIVE_BANKING_PACKAGES.some((prefix) => lower.startsWith(prefix));
}

const nativeModule =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<NativeSopanModule>('SopanScreenEngine')
    : null;

let fallbackObserving = false;
let fallbackDemoSnapshot: ScreenStateSnapshot | null = null;
const fallbackListeners = new Set<(state: ScreenStateSnapshot) => void>();

export const SopanScreenEngine = {
  isNativeAvailable(): boolean {
    return nativeModule !== null;
  },

  async getStatus(): Promise<SopanEngineStatus> {
    if (nativeModule) {
      try {
        return await nativeModule.getStatus();
      } catch {
        // Fall through to safe fallback status
      }
    }
    return {
      nativeModuleAvailable: false,
      accessibilityEnabled: false,
      isObserving: fallbackObserving,
      ocrAvailable: false,
      platform: Platform.OS,
    };
  },

  async isAccessibilityEnabled(): Promise<boolean> {
    if (nativeModule) {
      try {
        return await nativeModule.isAccessibilityEnabled();
      } catch {
        return false;
      }
    }
    return false;
  },

  async requestAccessibilityPermission(): Promise<boolean> {
    if (nativeModule) {
      return await nativeModule.requestAccessibilityPermission();
    }
    return false;
  },

  async startGuidance(): Promise<boolean> {
    if (nativeModule) {
      return await nativeModule.startGuidance();
    }
    fallbackObserving = true;
    return true;
  },

  async stopGuidance(): Promise<boolean> {
    if (nativeModule) {
      return await nativeModule.stopGuidance();
    }
    fallbackObserving = false;
    return true;
  },

  async getCurrentScreenState(): Promise<ScreenStateSnapshot | null> {
    if (nativeModule) {
      try {
        const snapshot = await nativeModule.getCurrentScreenState();
        if (snapshot && isSensitiveBankingPackage(snapshot.packageName)) {
          return {
            packageName: snapshot.packageName,
            screenTitle: 'Protected Banking Screen',
            visibleText: [],
            interactiveElements: [],
            detectedButtons: [],
            inputFields: [],
            workflowState: 'SENSITIVE_BLOCKED',
            confidence: 1.0,
            isSensitiveScreen: true,
            source: 'accessibility',
          };
        }
        return snapshot;
      } catch {
        return null;
      }
    }
    return fallbackDemoSnapshot;
  },

  /**
   * Controlled Demo App emitter for testing real-time screen-state transitions
   * when running in Expo Go, Web, or unit tests without AccessibilityService attached.
   */
  emitDemoScreenState(snapshot: ScreenStateSnapshot): void {
    const safeSnapshot: ScreenStateSnapshot = isSensitiveBankingPackage(snapshot.packageName)
      ? {
          packageName: snapshot.packageName,
          screenTitle: 'Protected Banking Screen',
          visibleText: [],
          interactiveElements: [],
          detectedButtons: [],
          inputFields: [],
          workflowState: 'SENSITIVE_BLOCKED',
          confidence: 1.0,
          isSensitiveScreen: true,
          source: 'demo',
        }
      : { ...snapshot, source: snapshot.source ?? 'demo' };

    fallbackDemoSnapshot = safeSnapshot;
    fallbackListeners.forEach((cb) => cb(safeSnapshot));
  },

  addScreenStateListener(
    listener: (snapshot: ScreenStateSnapshot) => void
  ): { remove: () => void } {
    if (nativeModule?.addListener) {
      const sub = nativeModule.addListener('onScreenStateChanged', (snapshot) => {
        if (isSensitiveBankingPackage(snapshot.packageName)) {
          listener({
            packageName: snapshot.packageName,
            screenTitle: 'Protected Banking Screen',
            visibleText: [],
            interactiveElements: [],
            detectedButtons: [],
            inputFields: [],
            workflowState: 'SENSITIVE_BLOCKED',
            confidence: 1.0,
            isSensitiveScreen: true,
            source: 'accessibility',
          });
          return;
        }
        listener(snapshot);
      });
      return sub;
    }

    fallbackListeners.add(listener);
    return {
      remove: () => {
        fallbackListeners.delete(listener);
      },
    };
  },
};
