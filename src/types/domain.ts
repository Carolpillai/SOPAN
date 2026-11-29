import { SupportedLanguage } from '@/i18n';
import { FontScalePreset } from '@/theme/tokens';

export type SessionMode = 'learn' | 'help';

export interface AccessibilitySettings {
  fontSize: FontScalePreset;
  highContrast: boolean;
  reducedMotion: boolean;
  voiceOutputEnabled: boolean;
  speechRate: number; // 0.75 (slow/clear) to 1.15 (normal)
}

export interface UserProfile {
  userId: string;
  preferredName: string;
  language: SupportedLanguage;
  preferredMode: SessionMode;
  accessibility: AccessibilitySettings;
  onboardingCompleted: boolean;
  consentScreenAccess: boolean;
  consentAnalyticsSync: boolean;
  consentResearch: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TaskSessionStatus = 'in_progress' | 'completed' | 'abandoned';

export interface TaskSession {
  sessionId: string;
  userId: string;
  workflowId: string;
  mode: SessionMode;
  status: TaskSessionStatus;
  startTime: string;
  completionTime?: string;
  durationSeconds: number;
  instructionsShown: number;
  assistancePrompts: number;
  mistakesCount: number;
  recoveryAttempts: number;
  completedIndependently: boolean;
}

export interface LearningProgressRecord {
  userId: string;
  workflowId: string;
  attempts: number;
  successfulAttempts: number;
  independentCompletions: number;
  averageCompletionTimeSec: number;
  averagePrompts: number;
  averageMistakes: number;
  commonErrors: string[];
  lastPracticedAt: string;
}

export type ContactVerificationStatus = 'pending' | 'verified' | 'revoked';

export interface TrustedContactPermissions {
  canReceiveHelpRequests: boolean;
  canViewLearningProgress: boolean;
}

export interface TrustedContact {
  contactId: string;
  userId: string;
  contactName: string;
  relationship: string;
  phoneNumber: string;
  verificationStatus: ContactVerificationStatus;
  verificationCode: string;
  permissions: TrustedContactPermissions;
  createdAt: string;
}

export type SafetyRiskLevel = 'LOW_APPARENT_RISK' | 'NEEDS_ATTENTION' | 'HIGH_RISK';

export interface SafetyEvent {
  eventId: string;
  userId: string;
  riskLevel: SafetyRiskLevel;
  eventType: string;
  indicators: string[];
  explanation: string;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  suggestedWorkflowId?: string;
  isFallback?: boolean;
  timestamp: string;
}

export type ResearchCondition = 'A_CONVENTIONAL' | 'B_FIXED_TUTORIAL' | 'C_SOPAN_ADAPTIVE';

export interface ResearchTrialRecord {
  trialId: string;
  participantAnonId: string;
  condition: ResearchCondition;
  workflowId: string;
  completed: boolean;
  independentCompletion: boolean;
  completionTimeSec: number;
  errorCount: number;
  assistancePrompts: number;
  retentionScore: number; // 1-5
  confidenceScore: number; // 1-5
  satisfactionScore: number; // 1-5
  isSimulated: boolean;
  recordedAt: string;
}
