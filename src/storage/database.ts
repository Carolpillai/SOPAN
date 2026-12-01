import { requireOptionalNativeModule } from 'expo';
import type * as SQLiteTypes from 'expo-sqlite';
import { Platform } from 'react-native';
import {
  ConversationMessage,
  LearningProgressRecord,
  ResearchTrialRecord,
  SafetyEvent,
  TaskSession,
  TrustedContact,
  UserProfile,
} from '@/types/domain';

let dbInstance: SQLiteTypes.SQLiteDatabase | null = null;
let initPromise: Promise<SQLiteTypes.SQLiteDatabase | null> | null = null;

// In-memory store (persisted to localStorage on Web) used when native SQLite is unavailable
const WEB_STORAGE_KEY = 'sopan_web_store_v1';

const inMemoryStore = {
  profile: null as UserProfile | null,
  sessions: [] as TaskSession[],
  progress: new Map<string, LearningProgressRecord>(),
  contacts: [] as TrustedContact[],
  safetyEvents: [] as SafetyEvent[],
  messages: [] as ConversationMessage[],
  researchTrials: [] as ResearchTrialRecord[],
};

let webHydrated = false;
function hydrateWebStore(): void {
  if (webHydrated || Platform.OS !== 'web' || typeof window === 'undefined') return;
  webHydrated = true;
  try {
    const raw = window.localStorage.getItem(WEB_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      profile?: UserProfile | null;
      sessions?: TaskSession[];
      progress?: Array<[string, LearningProgressRecord]>;
      contacts?: TrustedContact[];
      safetyEvents?: SafetyEvent[];
      messages?: ConversationMessage[];
      researchTrials?: ResearchTrialRecord[];
    };
    if (parsed.profile) inMemoryStore.profile = parsed.profile;
    if (Array.isArray(parsed.sessions)) inMemoryStore.sessions = parsed.sessions;
    if (Array.isArray(parsed.progress)) inMemoryStore.progress = new Map(parsed.progress);
    if (Array.isArray(parsed.contacts)) inMemoryStore.contacts = parsed.contacts;
    if (Array.isArray(parsed.safetyEvents)) inMemoryStore.safetyEvents = parsed.safetyEvents;
    if (Array.isArray(parsed.messages)) inMemoryStore.messages = parsed.messages;
    if (Array.isArray(parsed.researchTrials)) inMemoryStore.researchTrials = parsed.researchTrials;
  } catch {
    // Ignore corrupted localStorage
  }
}

function persistWebStore(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WEB_STORAGE_KEY,
      JSON.stringify({
        profile: inMemoryStore.profile,
        sessions: inMemoryStore.sessions,
        progress: Array.from(inMemoryStore.progress.entries()),
        contacts: inMemoryStore.contacts,
        safetyEvents: inMemoryStore.safetyEvents,
        messages: inMemoryStore.messages,
        researchTrials: inMemoryStore.researchTrials,
      })
    );
  } catch {
    // Ignore quota errors
  }
}

async function getDb(): Promise<SQLiteTypes.SQLiteDatabase | null> {
  if (Platform.OS === 'web') {
    hydrateWebStore();
    return null;
  }
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // Check optionally before require('expo-sqlite') because Metro's guardedLoadModule
      // reports top-level requireNativeModule throws as fatal RedBox errors despite try/catch.
      if (
        typeof requireOptionalNativeModule === 'function' &&
        !requireOptionalNativeModule('ExpoSQLite')
      ) {
        return null;
      }
      // Lazy-require expo-sqlite so environments without ExpoSQLite never evaluate requireNativeModule('ExpoSQLite')
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const SQLite = require('expo-sqlite') as typeof SQLiteTypes;
      const db = await SQLite.openDatabaseAsync('sopan.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS user_profile (
          user_id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS task_sessions (
          session_id TEXT PRIMARY KEY NOT NULL,
          workflow_id TEXT NOT NULL,
          status TEXT NOT NULL,
          data TEXT NOT NULL,
          start_time TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS learning_progress (
          workflow_id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL,
          last_practiced_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS trusted_contacts (
          contact_id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS safety_events (
          event_id TEXT PRIMARY KEY NOT NULL,
          risk_level TEXT NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS conversation_history (
          id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL,
          timestamp TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS research_trials (
          trial_id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL,
          recorded_at TEXT NOT NULL
        );
      `);
      dbInstance = db;
      return db;
    } catch {
      return null;
    }
  })();

  return initPromise;
}

export async function loadUserProfile(): Promise<UserProfile | null> {
  const db = await getDb();
  if (!db) return inMemoryStore.profile;
  const row = await db.getFirstAsync<{ data: string }>(
    'SELECT data FROM user_profile LIMIT 1'
  );
  return row ? (JSON.parse(row.data) as UserProfile) : null;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.profile = profile;
    persistWebStore();
    return;
  }
  await db.runAsync(
    `INSERT INTO user_profile (user_id, data, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    [profile.userId, JSON.stringify(profile), profile.updatedAt]
  );
}

export async function saveTaskSession(session: TaskSession): Promise<void> {
  const db = await getDb();
  if (!db) {
    const idx = inMemoryStore.sessions.findIndex((s) => s.sessionId === session.sessionId);
    if (idx >= 0) inMemoryStore.sessions[idx] = session;
    else inMemoryStore.sessions.unshift(session);
    return;
  }
  await db.runAsync(
    `INSERT INTO task_sessions (session_id, workflow_id, status, data, start_time)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET status = excluded.status, data = excluded.data`,
    [session.sessionId, session.workflowId, session.status, JSON.stringify(session), session.startTime]
  );
}

export async function loadTaskSessions(limit = 50): Promise<TaskSession[]> {
  const db = await getDb();
  if (!db) return inMemoryStore.sessions.slice(0, limit);
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM task_sessions ORDER BY start_time DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => JSON.parse(r.data) as TaskSession);
}

export async function saveLearningProgress(record: LearningProgressRecord): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.progress.set(record.workflowId, record);
    return;
  }
  await db.runAsync(
    `INSERT INTO learning_progress (workflow_id, data, last_practiced_at)
     VALUES (?, ?, ?)
     ON CONFLICT(workflow_id) DO UPDATE SET data = excluded.data, last_practiced_at = excluded.last_practiced_at`,
    [record.workflowId, JSON.stringify(record), record.lastPracticedAt]
  );
}

export async function loadAllLearningProgress(): Promise<LearningProgressRecord[]> {
  const db = await getDb();
  if (!db) return Array.from(inMemoryStore.progress.values());
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM learning_progress ORDER BY last_practiced_at DESC'
  );
  return rows.map((r) => JSON.parse(r.data) as LearningProgressRecord);
}

export async function saveTrustedContact(contact: TrustedContact): Promise<void> {
  const db = await getDb();
  if (!db) {
    const idx = inMemoryStore.contacts.findIndex((c) => c.contactId === contact.contactId);
    if (idx >= 0) inMemoryStore.contacts[idx] = contact;
    else inMemoryStore.contacts.unshift(contact);
    return;
  }
  await db.runAsync(
    `INSERT INTO trusted_contacts (contact_id, data, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(contact_id) DO UPDATE SET data = excluded.data`,
    [contact.contactId, JSON.stringify(contact), contact.createdAt]
  );
}

export async function loadTrustedContacts(): Promise<TrustedContact[]> {
  const db = await getDb();
  if (!db) return [...inMemoryStore.contacts];
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM trusted_contacts ORDER BY created_at DESC'
  );
  return rows.map((r) => JSON.parse(r.data) as TrustedContact);
}

export async function deleteTrustedContact(contactId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.contacts = inMemoryStore.contacts.filter((c) => c.contactId !== contactId);
    return;
  }
  await db.runAsync('DELETE FROM trusted_contacts WHERE contact_id = ?', [contactId]);
}

export async function saveSafetyEvent(event: SafetyEvent): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.safetyEvents.unshift(event);
    return;
  }
  await db.runAsync(
    `INSERT INTO safety_events (event_id, risk_level, data, created_at)
     VALUES (?, ?, ?, ?)`,
    [event.eventId, event.riskLevel, JSON.stringify(event), event.createdAt]
  );
}

export async function loadSafetyEvents(limit = 30): Promise<SafetyEvent[]> {
  const db = await getDb();
  if (!db) return inMemoryStore.safetyEvents.slice(0, limit);
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM safety_events ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => JSON.parse(r.data) as SafetyEvent);
}

export async function saveConversationMessage(message: ConversationMessage): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.messages.push(message);
    persistWebStore();
    return;
  }
  await db.runAsync(
    `INSERT INTO conversation_history (id, data, timestamp) VALUES (?, ?, ?)`,
    [message.id, JSON.stringify(message), message.timestamp]
  );
}

export async function loadConversationHistory(limit = 40): Promise<ConversationMessage[]> {
  const db = await getDb();
  if (!db) return inMemoryStore.messages.slice(-limit);
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM conversation_history ORDER BY timestamp ASC LIMIT ?',
    [limit]
  );
  return rows.map((r) => JSON.parse(r.data) as ConversationMessage);
}

export async function clearConversationHistory(): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.messages = [];
    persistWebStore();
    return;
  }
  await db.runAsync('DELETE FROM conversation_history');
}

export async function saveResearchTrial(trial: ResearchTrialRecord): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.researchTrials.unshift(trial);
    return;
  }
  await db.runAsync(
    `INSERT INTO research_trials (trial_id, data, recorded_at) VALUES (?, ?, ?)`,
    [trial.trialId, JSON.stringify(trial), trial.recordedAt]
  );
}

export async function loadResearchTrials(): Promise<ResearchTrialRecord[]> {
  const db = await getDb();
  if (!db) return [...inMemoryStore.researchTrials];
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM research_trials ORDER BY recorded_at DESC'
  );
  return rows.map((r) => JSON.parse(r.data) as ResearchTrialRecord);
}

export async function deleteAllLocalData(): Promise<void> {
  const db = await getDb();
  if (!db) {
    inMemoryStore.profile = null;
    inMemoryStore.sessions = [];
    inMemoryStore.progress.clear();
    inMemoryStore.contacts = [];
    inMemoryStore.safetyEvents = [];
    inMemoryStore.messages = [];
    inMemoryStore.researchTrials = [];
    return;
  }
  await db.execAsync(`
    DELETE FROM user_profile;
    DELETE FROM task_sessions;
    DELETE FROM learning_progress;
    DELETE FROM trusted_contacts;
    DELETE FROM safety_events;
    DELETE FROM conversation_history;
    DELETE FROM research_trials;
  `);
}
