import React, { useEffect, useState } from 'react';
import { Share, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import { interpolate } from '@/i18n';
import {
  addTrustedContact,
  buildConsentScopedHelpMessage,
  listTrustedContacts,
  removeTrustedContact,
  revokeTrustedContact,
  updateTrustedContactPermissions,
  verifyTrustedContact,
} from '@/services/contacts/trustedContactsService';
import { TrustedContact } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function TrustedContactsScreen() {
  const { t, profile, scaledFont } = useSopan();
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});

  const refresh = async () => {
    setContacts(await listTrustedContacts());
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleAdd = async () => {
    if (!name.trim() || !phone.trim() || !profile) return;
    await addTrustedContact({
      userId: profile.userId,
      contactName: name,
      relationship: relation || 'Family',
      phoneNumber: phone,
    });
    setName('');
    setRelation('');
    setPhone('');
    await refresh();
  };

  const handleRequestHelp = async (contact: TrustedContact) => {
    const message = buildConsentScopedHelpMessage({
      userName: profile?.preferredName ?? '',
      taskTitle: 'Guided Smartphone Task',
      currentStepSummary: `Shared with ${contact.contactName} (${contact.relationship})`,
    });
    await Share.share({ message });
  };

  return (
    <SopanScreenContainer title={t.contacts.title} subtitle={t.contacts.subtitle}>
      <SopanCard tone="safe">
        <SopanText size={14} weight="600">
          {t.contacts.privacyGuarantee}
        </SopanText>
      </SopanCard>

      {/* Add Trusted Contact Form */}
      <SopanCard>
        <SopanText size={17} weight="800" style={{ marginBottom: 8 }}>
          {t.contacts.addContact}
        </SopanText>
        <View style={styles.form}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.contacts.namePlaceholder}
            placeholderTextColor={SOPAN_COLORS.textMuted}
            style={[styles.input, { fontSize: scaledFont(16) }]}
          />
          <TextInput
            value={relation}
            onChangeText={setRelation}
            placeholder={t.contacts.relationPlaceholder}
            placeholderTextColor={SOPAN_COLORS.textMuted}
            style={[styles.input, { fontSize: scaledFont(16) }]}
          />
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder={t.contacts.phonePlaceholder}
            placeholderTextColor={SOPAN_COLORS.textMuted}
            style={[styles.input, { fontSize: scaledFont(16) }]}
          />
          <SopanButton
            label={t.contacts.addContact}
            icon="person-add"
            onPress={() => void handleAdd()}
          />
        </View>
      </SopanCard>

      {contacts.length === 0 ? (
        <SopanCard>
          <SopanText size={15} muted>
            {t.contacts.noContacts}
          </SopanText>
        </SopanCard>
      ) : (
        contacts.map((c) => (
          <SopanCard key={c.contactId}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <SopanText size={18} weight="800">
                  {c.contactName} ({c.relationship})
                </SopanText>
                <SopanText size={14} muted>
                  {c.phoneNumber} • {c.verificationStatus.toUpperCase()}
                </SopanText>
              </View>
            </View>

            {c.verificationStatus === 'pending' ? (
              <View style={styles.verifyBox}>
                <SopanText size={13} color={SOPAN_COLORS.tealDark}>
                  {interpolate(t.contacts.verifyCodeLabel, { code: c.verificationCode })}
                </SopanText>
                <View style={styles.verifyRow}>
                  <TextInput
                    value={codeInputs[c.contactId] ?? ''}
                    onChangeText={(txt) =>
                      setCodeInputs((prev) => ({ ...prev, [c.contactId]: txt }))
                    }
                    placeholder="6-digit code"
                    keyboardType="number-pad"
                    style={[styles.codeInput, { fontSize: scaledFont(15) }]}
                  />
                  <SopanButton
                    label={t.common.verified}
                    onPress={async () => {
                      await verifyTrustedContact(c, codeInputs[c.contactId] ?? '');
                      await refresh();
                    }}
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.permRow}>
              <SopanText size={15} style={{ flex: 1 }}>
                {t.contacts.shareProgressBtn}
              </SopanText>
              <Switch
                value={c.permissions.canViewLearningProgress}
                onValueChange={async (val) => {
                  await updateTrustedContactPermissions(c, {
                    ...c.permissions,
                    canViewLearningProgress: val,
                  });
                  await refresh();
                }}
              />
            </View>

            <View style={styles.actionRow}>
              <SopanButton
                label={t.contacts.requestHelpBtn}
                icon="share-social-outline"
                disabled={c.verificationStatus === 'revoked'}
                onPress={() => void handleRequestHelp(c)}
                style={{ flex: 1 }}
              />
              {c.verificationStatus !== 'revoked' ? (
                <SopanButton
                  label={t.common.revoke}
                  variant="warning"
                  onPress={async () => {
                    await revokeTrustedContact(c);
                    await refresh();
                  }}
                />
              ) : (
                <SopanButton
                  label={t.common.delete}
                  variant="danger"
                  onPress={async () => {
                    await removeTrustedContact(c.contactId);
                    await refresh();
                  }}
                />
              )}
            </View>
          </SopanCard>
        ))
      )}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 10,
  },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    borderRadius: SOPAN_RADII.md,
    paddingHorizontal: 14,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verifyBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
    gap: 8,
  },
  verifyRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  codeInput: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
    borderRadius: SOPAN_RADII.sm,
    paddingHorizontal: 12,
    backgroundColor: SOPAN_COLORS.surface,
    color: SOPAN_COLORS.navy,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    minHeight: 48,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
