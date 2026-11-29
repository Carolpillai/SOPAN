import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const memoryFallback = new Map<string, string>();

const KEYS = {
  DEVICE_USER_ID: 'sopan_device_user_id',
  PRIVACY_CONSENT_TS: 'sopan_privacy_consent_ts',
} as const;

async function isSecureStoreAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (await isSecureStoreAvailable()) {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  memoryFallback.set(key, value);
}

export async function getSecureItem(key: string): Promise<string | null> {
  if (await isSecureStoreAvailable()) {
    return await SecureStore.getItemAsync(key);
  }
  return memoryFallback.get(key) ?? null;
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (await isSecureStoreAvailable()) {
    await SecureStore.deleteItemAsync(key);
    return;
  }
  memoryFallback.delete(key);
}

export async function getOrCreateLocalUserId(): Promise<string> {
  const existing = await getSecureItem(KEYS.DEVICE_USER_ID);
  if (existing) return existing;

  const generated = `sopan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await setSecureItem(KEYS.DEVICE_USER_ID, generated);
  return generated;
}

export async function recordPrivacyConsentTimestamp(): Promise<string> {
  const ts = new Date().toISOString();
  await setSecureItem(KEYS.PRIVACY_CONSENT_TS, ts);
  return ts;
}

export async function clearAllSecureItems(): Promise<void> {
  await deleteSecureItem(KEYS.DEVICE_USER_ID);
  await deleteSecureItem(KEYS.PRIVACY_CONSENT_TS);
  memoryFallback.clear();
}
