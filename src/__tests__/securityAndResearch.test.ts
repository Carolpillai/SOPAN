import { isSensitiveBankingPackage } from '@modules/sopan-screen-engine';
import {
  addTrustedContact,
  revokeTrustedContact,
  verifyTrustedContact,
} from '@/services/contacts/trustedContactsService';
import {
  exportAnonymisedResearchJson,
  recordConsentedResearchTrial,
  SIMULATED_AAVISHKAR_TRIALS,
  summarizeByCondition,
} from '@/services/research/researchService';

describe('Security, Trusted Contacts & Research Evaluation', () => {
  it('blocks sensitive banking & UPI packages from screen inspection', () => {
    expect(isSensitiveBankingPackage('com.sbi.lotusintouch')).toBe(true);
    expect(isSensitiveBankingPackage('com.phonepe.app')).toBe(true);
    expect(isSensitiveBankingPackage('com.sopan.demo.portal')).toBe(false);
  });

  it('verifies and revokes trusted contacts properly', async () => {
    const contact = await addTrustedContact({
      userId: 'u1',
      contactName: 'Priya',
      relationship: 'Daughter',
      phoneNumber: '9876543210',
    });
    expect(contact.verificationStatus).toBe('pending');

    const wrong = await verifyTrustedContact(contact, '000000');
    expect(wrong.verified).toBe(false);

    const ok = await verifyTrustedContact(contact, contact.verificationCode);
    expect(ok.verified).toBe(true);
    expect(ok.updated.verificationStatus).toBe('verified');

    const revoked = await revokeTrustedContact(ok.updated);
    expect(revoked.verificationStatus).toBe('revoked');
    expect(revoked.permissions.canReceiveHelpRequests).toBe(false);
  });

  it('enforces research consent before recording or exporting data', async () => {
    const denied = await recordConsentedResearchTrial(false, {
      participantAnonId: 'P1',
      condition: 'C_SOPAN_ADAPTIVE',
      workflowId: 'download_document',
      completed: true,
      independentCompletion: true,
      completionTimeSec: 200,
      errorCount: 0,
      assistancePrompts: 1,
      retentionScore: 5,
      confidenceScore: 5,
      satisfactionScore: 5,
    });
    expect(denied).toBeNull();
    expect(await exportAnonymisedResearchJson(false, true)).toBeNull();

    const summaries = summarizeByCondition(SIMULATED_AAVISHKAR_TRIALS);
    expect(summaries).toHaveLength(3);
    expect(summaries[2]?.condition).toBe('C_SOPAN_ADAPTIVE');
    expect(summaries[2]?.independentRatePct).toBe(100);
  });
});
