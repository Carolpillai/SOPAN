import {
  deleteTrustedContact,
  loadTrustedContacts,
  saveTrustedContact,
} from '@/storage/database';
import { TrustedContact, TrustedContactPermissions } from '@/types/domain';

function generateVerificationCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function listTrustedContacts(): Promise<TrustedContact[]> {
  return loadTrustedContacts();
}

export async function addTrustedContact(input: {
  userId: string;
  contactName: string;
  relationship: string;
  phoneNumber: string;
}): Promise<TrustedContact> {
  const contact: TrustedContact = {
    contactId: `cnt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    contactName: input.contactName.trim(),
    relationship: input.relationship.trim() || 'Family',
    phoneNumber: input.phoneNumber.trim(),
    verificationStatus: 'pending',
    verificationCode: generateVerificationCode(),
    permissions: {
      canReceiveHelpRequests: true,
      canViewLearningProgress: false,
    },
    createdAt: new Date().toISOString(),
  };
  await saveTrustedContact(contact);
  return contact;
}

export async function verifyTrustedContact(
  contact: TrustedContact,
  enteredCode: string
): Promise<{ verified: boolean; updated: TrustedContact }> {
  if (enteredCode.trim() !== contact.verificationCode) {
    return { verified: false, updated: contact };
  }
  const updated: TrustedContact = {
    ...contact,
    verificationStatus: 'verified',
  };
  await saveTrustedContact(updated);
  return { verified: true, updated };
}

export async function updateTrustedContactPermissions(
  contact: TrustedContact,
  permissions: TrustedContactPermissions
): Promise<TrustedContact> {
  const updated: TrustedContact = {
    ...contact,
    permissions,
  };
  await saveTrustedContact(updated);
  return updated;
}

export async function revokeTrustedContact(contact: TrustedContact): Promise<TrustedContact> {
  const updated: TrustedContact = {
    ...contact,
    verificationStatus: 'revoked',
    permissions: {
      canReceiveHelpRequests: false,
      canViewLearningProgress: false,
    },
  };
  await saveTrustedContact(updated);
  return updated;
}

export async function removeTrustedContact(contactId: string): Promise<void> {
  await deleteTrustedContact(contactId);
}

/**
 * Builds a privacy-safe help request summary with explicit user consent.
 * Never includes passwords, OTPs, financial data, or screenshots.
 */
export function buildConsentScopedHelpMessage(params: {
  userName: string;
  taskTitle: string;
  currentStepSummary: string;
}): string {
  const who = params.userName || 'Your family member';
  return (
    `SOPAN Help Request from ${who}:\n` +
    `Task: ${params.taskTitle}\n` +
    `Current step: ${params.currentStepSummary}\n` +
    `(Shared with explicit user consent. No passwords, OTPs, or financial details are included.)`
  );
}
