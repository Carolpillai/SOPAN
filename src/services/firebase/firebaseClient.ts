import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, Auth } from 'firebase/auth';
import { getFirestore, doc, setDoc, Firestore } from 'firebase/firestore';
import { LearningProgressRecord, SafetyEvent, TaskSession, UserProfile } from '@/types/domain';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function ensureFirebase(): { auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured()) return null;
  if (!app) {
    app = getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
  if (!auth || !db) return null;
  return { auth, db };
}

export async function syncProfileToFirestore(profile: UserProfile): Promise<boolean> {
  if (!profile.consentAnalyticsSync) return false;
  const fb = ensureFirebase();
  if (!fb) return false;

  try {
    if (!fb.auth.currentUser) {
      await signInAnonymously(fb.auth);
    }
    const uid = fb.auth.currentUser?.uid ?? profile.userId;
    await setDoc(
      doc(fb.db, 'users', uid),
      {
        userId: uid,
        preferredName: profile.preferredName,
        language: profile.language,
        fontSize: profile.accessibility.fontSize,
        updatedAt: profile.updatedAt,
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function syncProgressToFirestore(
  consentSync: boolean,
  record: LearningProgressRecord
): Promise<boolean> {
  if (!consentSync) return false;
  const fb = ensureFirebase();
  if (!fb || !fb.auth.currentUser) return false;

  try {
    const uid = fb.auth.currentUser.uid;
    await setDoc(doc(fb.db, 'users', uid, 'learningProgress', record.workflowId), record, {
      merge: true,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncSessionToFirestore(
  consentSync: boolean,
  session: TaskSession
): Promise<boolean> {
  if (!consentSync) return false;
  const fb = ensureFirebase();
  if (!fb || !fb.auth.currentUser) return false;

  try {
    const uid = fb.auth.currentUser.uid;
    await setDoc(doc(fb.db, 'users', uid, 'taskSessions', session.sessionId), session, {
      merge: true,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncSafetyEventToFirestore(
  consentSync: boolean,
  event: SafetyEvent
): Promise<boolean> {
  if (!consentSync) return false;
  const fb = ensureFirebase();
  if (!fb || !fb.auth.currentUser) return false;

  try {
    const uid = fb.auth.currentUser.uid;
    await setDoc(doc(fb.db, 'users', uid, 'safetyEvents', event.eventId), event, {
      merge: true,
    });
    return true;
  } catch {
    return false;
  }
}
