import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { SOPAN_COLORS } from '@/theme/tokens';

export default function SafetyCentreScreen() {
  const { t } = useSopan();

  const lessons = [
    {
      title: '1. Never share OTP, ATM PIN, or UPI PIN',
      body: 'No bank, government office, or customer care agent ever asks for your OTP or PIN.',
    },
    {
      title: '2. Beware of Urgent Threats',
      body: 'Messages saying "Your electricity will be cut tonight" or "KYC blocked in 2 hours" are classic scams.',
    },
    {
      title: '3. Never install AnyDesk / TeamViewer for strangers',
      body: 'Remote-access apps let strangers see and control your phone screen.',
    },
  ];

  return (
    <SopanScreenContainer title={t.safety.title} subtitle={t.safety.subtitle}>
      <SopanCard tone="warning">
        <View style={styles.row}>
          <Ionicons name="shield-half" size={28} color={SOPAN_COLORS.warning} />
          <View style={{ flex: 1 }}>
            <SopanText size={17} weight="800" color={SOPAN_COLORS.warning}>
              {t.safety.neverShareTitle}
            </SopanText>
            <SopanText size={15} style={{ marginTop: 4 }}>
              {t.safety.neverShareBody}
            </SopanText>
          </View>
        </View>
      </SopanCard>

      <SopanButton
        label={t.safety.checkMessageBtn}
        icon="search-circle"
        onPress={() => router.push('/scam-analysis')}
      />
      <SopanText size={14} muted>
        {t.safety.checkMessageDesc}
      </SopanText>

      <SopanText size={19} weight="800" style={{ marginTop: 8 }}>
        {t.safety.lessonsTitle}
      </SopanText>

      {lessons.map((lesson) => (
        <SopanCard key={lesson.title}>
          <SopanText size={16} weight="800">
            {lesson.title}
          </SopanText>
          <SopanText size={15} muted style={{ marginTop: 4 }}>
            {lesson.body}
          </SopanText>
        </SopanCard>
      ))}
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
});
