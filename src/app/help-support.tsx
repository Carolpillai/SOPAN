import React from 'react';
import { router } from 'expo-router';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';

export default function HelpSupportScreen() {
  const { t } = useSopan();

  return (
    <SopanScreenContainer title={t.settings.helpSupportTitle}>
      <SopanCard>
        <SopanText size={17} weight="800">
          How does SOPAN help me?
        </SopanText>
        <SopanText size={15} muted style={{ marginTop: 6 }}>
          SOPAN gives you one calm step at a time, explains difficult phone words, and helps you
          spot scam messages before you tap anything risky.
        </SopanText>
      </SopanCard>

      <SopanCard>
        <SopanText size={17} weight="800">
          What if I get stuck?
        </SopanText>
        <SopanText size={15} muted style={{ marginTop: 6 }}>
          Tap “I Made a Mistake / Stuck” during any lesson for gentle recovery steps, or send a
          help request to a verified Trusted Contact.
        </SopanText>
      </SopanCard>

      <SopanButton
        label={t.home.trustedHelp}
        icon="people-outline"
        onPress={() => router.push('/trusted-contacts')}
      />
      <SopanButton
        label="Replay Welcome Guide"
        variant="outline"
        icon="refresh"
        onPress={() => router.push('/onboarding')}
      />
    </SopanScreenContainer>
  );
}
