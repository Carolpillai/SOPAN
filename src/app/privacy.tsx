import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { clearConversationHistory } from '@/storage/database';
import { recordPrivacyConsentTimestamp } from '@/storage/secureStorage';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS } from '@/theme/tokens';

export default function PrivacySettingsScreen() {
  const { profile, updateConsent, resetAllData, t } = useSopan();
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <SopanScreenContainer title={t.settings.privacyTitle}>
      <SopanCard tone="safe">
        <SopanText size={16} weight="800" color={SOPAN_COLORS.safe}>
          What SOPAN Never Collects
        </SopanText>
        <SopanText size={14} style={{ marginTop: 6 }}>
          SOPAN never reads or stores passwords, OTPs, UPI PINs, or banking screens. All learning
          data stays on your phone unless you turn on optional cloud sync below.
        </SopanText>
      </SopanCard>

      <SopanCard>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <SopanText size={16} weight="700">
              Screen Guidance Consent
            </SopanText>
            <SopanText size={13} muted>
              Allow SOPAN to inspect supported non-banking screens only when you start guidance.
            </SopanText>
          </View>
          <Switch
            value={profile?.consentScreenAccess ?? false}
            onValueChange={async (val) => {
              await updateConsent({ consentScreenAccess: val });
              await recordPrivacyConsentTimestamp();
            }}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <SopanText size={16} weight="700">
              Cloud Backup Sync (Firebase)
            </SopanText>
            <SopanText size={13} muted>
              Sync your learning progress securely. Works 100% offline when turned off.
            </SopanText>
          </View>
          <Switch
            value={profile?.consentAnalyticsSync ?? false}
            onValueChange={(val) => void updateConsent({ consentAnalyticsSync: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <SopanText size={16} weight="700">
              Aavishkar Research Participation
            </SopanText>
            <SopanText size={13} muted>
              Allow anonymised task metrics for academic evaluation. Never includes personal names.
            </SopanText>
          </View>
          <Switch
            value={profile?.consentResearch ?? false}
            onValueChange={(val) => void updateConsent({ consentResearch: val })}
            trackColor={{ true: SOPAN_COLORS.teal }}
          />
        </View>
      </SopanCard>

      <SopanButton
        label={t.settings.clearHistory}
        variant="outline"
        icon="trash-outline"
        onPress={async () => {
          await clearConversationHistory();
          setNotice('Conversation history cleared.');
        }}
      />

      <SopanButton
        label={t.settings.deleteAllData}
        variant="danger"
        icon="warning-outline"
        onPress={async () => {
          await resetAllData();
          router.replace('/onboarding');
        }}
      />

      {notice ? (
        <SopanCard tone="tinted">
          <SopanText size={14} weight="700">
            {notice}
          </SopanText>
        </SopanCard>
      ) : null}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: SOPAN_COLORS.border,
    marginVertical: 8,
  },
});
