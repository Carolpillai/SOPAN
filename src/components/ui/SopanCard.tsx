import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import { SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

interface SopanCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  tone?: 'default' | 'tinted' | 'warning' | 'danger' | 'safe';
}

export function SopanCard({ children, style, tone = 'default' }: SopanCardProps) {
  const { profile } = useSopan();
  const highContrast = profile?.accessibility.highContrast ?? false;

  const bgMap: Record<NonNullable<SopanCardProps['tone']>, string> = {
    default: SOPAN_COLORS.surface,
    tinted: SOPAN_COLORS.surfaceTinted,
    warning: SOPAN_COLORS.warningBg,
    danger: SOPAN_COLORS.dangerBg,
    safe: SOPAN_COLORS.safeBg,
  };

  const borderMap: Record<NonNullable<SopanCardProps['tone']>, string> = {
    default: highContrast ? SOPAN_COLORS.highContrastBorder : SOPAN_COLORS.border,
    tinted: SOPAN_COLORS.teal,
    warning: SOPAN_COLORS.warning,
    danger: SOPAN_COLORS.danger,
    safe: SOPAN_COLORS.safe,
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: bgMap[tone],
          borderColor: borderMap[tone],
          borderWidth: highContrast ? 2 : 1.5,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: SOPAN_RADII.lg,
    padding: SOPAN_SPACING.md,
    shadowColor: '#14243B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
});
